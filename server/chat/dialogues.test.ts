import { createToken, verifyToken } from '../schema/types/User/helpers/auth'
import { requireDialogue } from './testing/requireDialogue'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import Database from 'better-sqlite3'
import { createDatabase, migrateDatabase } from '../database'
import { initializeSchema } from '../database/schema'
import { ChatStorage } from './storage'

const databases: ReturnType<typeof createDatabase>[] = []
const directories: string[] = []
const createStorage = async (): Promise<ChatStorage> => {
  const database = createDatabase()
  await migrateDatabase(database)
  databases.push(database)
  return new ChatStorage(database)
}

afterEach(async () => {
  await Promise.all(databases.splice(0).map((database) => database.destroy()))
  await Promise.all(
    directories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  )
  vi.unstubAllEnvs()
})

it('lists empty dialogues newest first with a stable tie breaker', async () => {
  const storage = await createStorage()
  expect(await storage.listDialogues()).toEqual([])
  for (const [chatDialogueId, createdAt] of [
    ['a'.repeat(48), 1],
    ['b'.repeat(48), 2],
    ['c'.repeat(48), 2],
  ] as const) {
    await storage
      .database('ChatDialogue')
      .insert({ id: chatDialogueId, createdAt })
  }
  expect((await storage.listDialogues()).map(({ id }) => id)).toEqual([
    'b'.repeat(48),
    'c'.repeat(48),
    'a'.repeat(48),
  ])
  expect(await storage.read('d'.repeat(48))).toEqual([])
  expect(await storage.listDialogues()).toHaveLength(3)
})

it('persists tokens and history across database reopening', async () => {
  const directory = await mkdtemp('server/database/data/chat-test-')
  directories.push(directory)
  vi.stubEnv('DATABASE_FILENAME', join(directory, 'chat.sqlite'))
  const first = await createStorage()
  const token = await createToken(null, first.database)
  const chatDialogueId = await requireDialogue(first, token)
  const message = {
    id: 'message',
    createdAt: new Date().toISOString(),
    role: 'assistant' as const,
    content: 'Answer',
    success: false,
    usage: { cachedTokens: 0 },
    replyToId: 'question',
    pageUrl: '/page',
  }

  await first.append(chatDialogueId, message)
  await first.database.destroy()
  const second = await createStorage()
  expect(await second.resolveDialogue(token)).toBe(chatDialogueId)
  expect(await second.read(chatDialogueId)).toEqual([message])
  expect(await second.listMessages()).toMatchObject([
    { status: 'error', usage: { cachedTokens: 0 } },
  ])
})

it('does not lose concurrent writes from separate database connections', async () => {
  const directory = await mkdtemp('server/database/data/chat-test-')
  directories.push(directory)
  vi.stubEnv('DATABASE_FILENAME', join(directory, 'chat.sqlite'))
  const first = await createStorage()
  const second = await createStorage()
  const tokens = await Promise.all([
    createToken(null, first.database),
    createToken(null, second.database),
  ])

  expect(await verifyToken(tokens[0], second.database)).toMatchObject({
    userId: null,
  })
  expect(await verifyToken(tokens[1], first.database)).toMatchObject({
    userId: null,
  })
  const chatDialogueId = await requireDialogue(first, tokens[0])
  await Promise.all(
    Array.from({ length: 20 }, (_, index) =>
      (index % 2 ? first : second).append(chatDialogueId, {
        id: `message-${index}`,
        createdAt: new Date().toISOString(),
        role: 'user',
        content: String(index),
      }),
    ),
  )
  expect(await first.read(chatDialogueId)).toHaveLength(20)
  expect(await second.listMessages()).toHaveLength(20)
  await expect(
    first.save(chatDialogueId, [
      { role: 'invalid' as 'user', content: 'Broken' },
    ]),
  ).rejects.toThrow()
  expect(await second.read(chatDialogueId)).toHaveLength(20)
})

it('upgrades schema version 1 without changing existing records and rejects unknown versions', () => {
  const connection = new Database(':memory:')
  try {
    initializeSchema(connection)
    connection.exec(
      `DROP TABLE ClientCertificateAccount;
      DROP TABLE PageErrorEvent;
      DROP TABLE PageError;
      DROP TABLE EthTransaction;
      DROP TABLE "Transaction";
      DROP INDEX TelegramAccount_externalKey;
      ALTER TABLE TelegramAccount DROP COLUMN externalKey;
      DROP TABLE ChatMessage; DROP TABLE ChatDialogue; DROP TABLE ChatSetting; PRAGMA user_version = 1; INSERT INTO User (id) VALUES ('existing');`,
    )
    initializeSchema(connection)
    initializeSchema(connection)
    expect(connection.pragma('user_version', { simple: true })).toBe(9)
    expect(connection.prepare('SELECT id FROM User').all()).toEqual([
      { id: 'existing' },
    ])
    expect(connection.prepare('SELECT * FROM ChatDialogue').all()).toEqual([])
    connection.pragma('user_version = 99')
    expect(() => initializeSchema(connection)).toThrow('Unsupported')
  } finally {
    connection.close()
  }
})
