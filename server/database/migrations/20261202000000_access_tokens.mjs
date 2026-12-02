import { Buffer } from 'node:buffer'
import { createHash, createHmac, randomUUID } from 'node:crypto'

/** @param {import('knex').Knex} db */
export async function up(db) {
  // Native ALTER preserves child rows; SQLite table rebuilds can trigger ON DELETE CASCADE.
  await db.raw('ALTER TABLE "ChatDialogue" RENAME COLUMN "chatId" TO "id"')
  await db.raw(
    'ALTER TABLE "ChatMessage" RENAME COLUMN "chatId" TO "chatDialogueId"',
  )
  await db.raw(
    'ALTER TABLE "ChatDialogue" ADD COLUMN "tokenId" TEXT REFERENCES "Token" ("id") ON DELETE SET NULL',
  )
  await db.raw(
    `ALTER TABLE "ChatDialogue" ADD COLUMN "requestId" TEXT NOT NULL DEFAULT ''`,
  )
  await db.raw(
    'ALTER TABLE "ChatDialogue" ADD COLUMN "userId" TEXT REFERENCES "User" ("id")',
  )
  await db.schema.alterTable('ChatDialogue', (t) => {
    t.index('userId')
    t.unique(['tokenId', 'channel', 'requestId'])
  })
  // Preserve existing signed tokens and their dialogue ownership.
  const setting = await db('ChatSetting').where({ id: 'signing-key' }).first()
  const dialogues = await db('ChatDialogue').select('id', 'createdAt')
  for (const dialogue of dialogues) {
    // Retain only a digest for exchanging a previously issued token for an Auth JWT.
    const signature = setting
      ? createHmac('sha256', Buffer.from(setting.value, 'hex'))
          .update(dialogue.id)
          .digest('hex')
      : null
    const tokenId = signature
      ? createHash('sha256').update(`${dialogue.id}.${signature}`).digest('hex')
      : randomUUID()
    await db('Token').insert({
      id: tokenId,
      userId: null,
      createdAt: dialogue.createdAt,
      expiredAt: null,
    })
    await db('ChatDialogue').where({ id: dialogue.id }).update({ tokenId })
  }
  await db.schema.dropTable('ChatSetting')
  await db.raw(
    'ALTER TABLE "ChatMessage" ADD COLUMN "userId" TEXT REFERENCES "User" ("id")',
  )
  await db.schema.alterTable('ChatMessage', (t) => {
    t.index('userId')
  })
  await db.schema.createTable('CodexDialog', (t) => {
    t.text('id').primary().notNullable()
    t.text('chatDialogueId')
      .notNullable()
      .unique()
      .references('id')
      .inTable('ChatDialogue')
      .onDelete('CASCADE')
    t.text('threadId').notNullable().unique()
    if (db.client.config.client === 'better-sqlite3') {
      t.bigInteger('createdAt')
        .notNullable()
        .defaultTo(db.raw('(unixepoch() * 1000)'))
    } else {
      t.timestamp('createdAt', { useTz: true })
        .notNullable()
        .defaultTo(db.fn.now())
    }
  })
}
export async function down() {
  throw new Error(
    'Восстановите резервную копию для отката миграции доступа и диалогов',
  )
}
