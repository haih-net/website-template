import {
  createToken,
  verifyToken,
  authenticate,
  jwtSecret,
} from './helpers/auth'
import { exchangeLegacyChatToken } from './helpers/exchangeLegacyChatToken'
import { createContext } from '../../../context'
import type { Request } from 'express'
import { createHmac, randomUUID } from 'node:crypto'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import jwt from 'jsonwebtoken'
import { afterEach, expect, it, vi } from 'vitest'
import { createDatabase, migrateDatabase } from '../../../database'
import { ChatStorage } from '../../../chat/storage'
import { migrateCodexSession } from '../CodexDialog/helpers/migrateCodexSession'

vi.mock('../../../codex/helpers/connectCodex', () => ({
  codexSecret: () => 'legacy-secret',
}))
const databases: ReturnType<typeof createDatabase>[] = []
afterEach(async () => {
  await Promise.all(databases.splice(0).map((db) => db.destroy()))
  vi.unstubAllEnvs()
})

it('сохраняет старые токены, историю и внешние ключи при миграции', async () => {
  const db = createDatabase()
  databases.push(db)
  await db.migrate.up({ name: '20261108000000_initial.mjs' })
  await db.migrate.up({ name: '20261115000000_call_rooms.mjs' })
  const id = 'a'.repeat(48)
  const secret = Buffer.alloc(32, 7)
  const token = `${id}.${createHmac('sha256', secret).update(id).digest('hex')}`
  await db('ChatSetting').insert({
    id: 'signing-key',
    value: secret.toString('hex'),
  })
  await db('ChatDialogue').insert({ chatId: id, createdAt: new Date() })
  const payload = JSON.stringify({
    id: 'old',
    role: 'user',
    content: 'Сохранить',
    createdAt: new Date().toISOString(),
  })

  await db('ChatMessage').insert({
    chatId: id,
    id: 'old',
    role: 'user',
    indexed: 1,
    payload,
  })
  await migrateDatabase(db)
  await db('CodexDialog').insert({
    id: 'codex',
    chatDialogueId: id,
    threadId: 'thread',
  })
  expect((await migrateDatabase(db))[1]).toEqual([])
  expect(await db('CodexDialog')).toEqual([
    {
      id: 'codex',
      chatDialogueId: id,
      threadId: 'thread',
      createdAt: expect.any(Date),
    },
  ])
  expect(await db.raw('PRAGMA foreign_key_check')).toEqual([])
  const storage = new ChatStorage(db)
  const exchanged = await exchangeLegacyChatToken(token, db)
  if (!exchanged) {
    throw new Error('Старый токен не обменян')
  }
  expect(await db.schema.hasTable('ChatSetting')).toBe(false)
  expect(await db.schema.hasTable('AccessToken')).toBe(false)
  expect(await db.schema.hasTable('AccessTokenSetting')).toBe(false)
  expect(await storage.resolveDialogue(exchanged)).toBe(id)
  expect(await storage.hasAccess(id, exchanged)).toBe(true)
  expect(
    await db('ChatMessage').first('payload', 'chatDialogueId', 'userId'),
  ).toEqual({ payload, chatDialogueId: id, userId: null })
  await expect(
    db('CodexDialog').insert({
      id: 'broken',
      chatDialogueId: 'missing',
      threadId: 'thread',
    }),
  ).rejects.toThrow()
  await expect(
    db('CodexDialog').insert({ id: 'broken', threadId: 'thread' }),
  ).rejects.toThrow()
  await db('ChatDialogue').where({ id }).delete()
  expect(await db('ChatMessage')).toEqual([])
  expect(await db('CodexDialog')).toEqual([])
})

it('отделяет доступ от диалогов и связывает пользователя без изменения старых сообщений', async () => {
  const db = createDatabase()
  databases.push(db)
  await migrateDatabase(db)
  const storage = new ChatStorage(db)
  const token = await createToken(null, storage.database)
  expect(await storage.listDialogues()).toEqual([])
  const ids = await Promise.all(
    Array.from({ length: 5 }, () => storage.resolveDialogue(token)),
  )

  expect(new Set(ids).size).toBe(1)
  const id = ids[0]
  if (!id) {
    throw new Error('Диалог не создан')
  }
  expect(id).not.toBe(token.split('.')[0])
  await storage.append(id, {
    id: 'anonymous',
    role: 'user',
    content: 'До входа',
    createdAt: new Date().toISOString(),
  })
  await db('User').insert({ id: 'user' })
  expect(await storage.resolveDialogue(token, 'user')).toBe(id)
  await storage.append(id, {
    id: 'authenticated',
    role: 'user',
    userId: 'user',
    content: 'После входа',
    createdAt: new Date().toISOString(),
  })
  expect(await db('ChatDialogue').where({ id }).first('userId')).toEqual({
    userId: 'user',
  })
  expect(await db('ChatMessage').orderBy('sequence').select('userId')).toEqual([
    { userId: null },
    { userId: 'user' },
  ])
  const feedback = await storage.resolveDialogue(
    token,
    'user',
    'feedback',
    'form-1',
  )

  const next = await storage.resolveDialogue(
    token,
    'user',
    'feedback',
    'form-2',
  )

  expect(new Set([id, feedback, next]).size).toBe(3)
  expect(
    await storage.hasAccess(id, await createToken(null, storage.database)),
  ).toBe(false)
})

it('переносит файловую сессию Codex один раз и продолжает её с общим доступом', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'codex-migration-'))
  try {
    vi.stubEnv('CODEX_SESSION_DIRECTORY', directory)
    const db = createDatabase()
    databases.push(db)
    await migrateDatabase(db)
    const storage = new ChatStorage(db)
    const sessionId = randomUUID()
    await writeFile(
      join(directory, `${sessionId}.json`),
      JSON.stringify({ threadId: 'existing-thread' }),
    )
    const legacy = jwt.sign({ sessionId }, 'legacy-secret', {
      algorithm: 'HS256',
      audience: 'website-codex-chat',
      issuer: 'website-chat',
    })

    const token = await createToken(null, storage.database)
    expect(await migrateCodexSession(legacy, token, db)).toBe(token)
    const renewed = await migrateCodexSession(
      legacy,
      await createToken(null, storage.database),
      db,
    )

    expect(await verifyToken(renewed, db)).toEqual(await verifyToken(token, db))
    const id = await storage.resolveDialogue(token)
    expect(
      await db('CodexDialog').select('chatDialogueId', 'threadId'),
    ).toEqual([{ chatDialogueId: id, threadId: 'existing-thread' }])
    expect((await db('CodexDialog').first()).createdAt).toBeInstanceOf(Date)
    expect(await verifyToken(legacy, storage.database)).toBeNull()
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})

it('принимает обычный Auth без пользователя и отклоняет неверный тип, подпись, истёкший и удалённый токен', async () => {
  const db = createDatabase()
  databases.push(db)
  await migrateDatabase(db)
  const token = await createToken(null, db)
  const record = await verifyToken(token, db)
  const storage = new ChatStorage(db)
  const chatDialogueId = await storage.resolveDialogue(token)
  expect(record).toMatchObject({ userId: null })
  expect(jwt.decode(token)).toMatchObject({
    type: 'Auth',
    userId: null,
    tokenId: record?.id,
  })
  expect(await authenticate(token, db)).toBeNull()
  const context = await createContext(
    { headers: { authorization: `Bearer ${token}` } } as Request,
    db,
  )

  expect(context.currentUser).toBeNull()
  expect(await db('User')).toEqual([])
  const payload = { userId: null, tokenId: record?.id, type: 'Auth' }
  expect(await verifyToken(jwt.sign(payload, 'wrong-secret'), db)).toBeNull()
  expect(
    await verifyToken(
      jwt.sign({ ...payload, type: 'Referrer' }, jwtSecret()),
      db,
    ),
  ).toBeNull()
  await db('Token')
    .where({ id: record?.id })
    .update({ expiredAt: new Date(Date.now() - 1000) })
  expect(await verifyToken(token, db)).toBeNull()
  await db('Token').where({ id: record?.id }).delete()
  expect(await verifyToken(token, db)).toBeNull()
  expect(
    await db('ChatDialogue').where({ id: chatDialogueId }).first('tokenId'),
  ).toEqual({ tokenId: null })
})
