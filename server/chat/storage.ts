import { verifyToken } from '../schema/types/User/helpers/auth'
import { lockDatabaseWrite } from '../database/lock'
import { randomBytes } from 'node:crypto'
import type { Knex } from 'knex'
import { getDatabase } from '../database'

export interface TokenUsage {
  inputTokens?: number
  cachedTokens?: number
  outputTokens?: number
}

export interface Message {
  userId?: string | null
  role: 'user' | 'assistant' | 'tool_call' | 'tool'
  content: string
  id?: string
  createdAt?: string
  success?: boolean
  replyToId?: string
  usage?: TokenUsage
  pageUrl?: string
}

export type DialogueChannel = 'chat' | 'feedback'

export interface DialogueIndex {
  userId: string | null
  channel: DialogueChannel
  id: string
  createdAt: string
}

export interface MessageIndex {
  userId?: string | null
  pageUrl?: string
  chatDialogueId: string
  usage?: TokenUsage
  id: string
  role: Message['role']
  createdAt: string
  success?: boolean
  status: 'success' | 'error' | 'unknown'
}

export type StoredMessage = Message & { id: string; createdAt: string }

interface MessageRow {
  userId: string | null
  indexed: number
  chatDialogueId: string
  payload: string
}

export class ChatStorage {
  constructor(private readonly providedDatabase?: Knex) {}

  get database(): Knex {
    return this.providedDatabase ?? getDatabase()
  }

  async resolveDialogue(
    token: string | undefined,
    userId?: string,
    channel: DialogueChannel = 'chat',
    requestId = '',
  ): Promise<string | null> {
    const tokenId = (await verifyToken(token, this.database))?.id
    if (!tokenId) {
      return null
    }
    return this.database.transaction(async (trx) => {
      await lockDatabaseWrite(trx, `access:${tokenId}`)
      const where = { tokenId, channel, requestId }
      let row = await trx<{ id: string; userId: string | null }>('ChatDialogue')
        .where(where)
        .first()

      if (!row) {
        row = { id: randomBytes(24).toString('hex'), userId: userId ?? null }
        await trx('ChatDialogue').insert({
          ...where,
          ...row,
          createdAt: new Date(),
        })
      } else if (userId && !row.userId) {
        await trx('ChatDialogue')
          .where({ id: row.id })
          .whereNull('userId')
          .update({ userId })
      }
      return row.id
    })
  }

  async hasAccess(
    id: string,
    token: string | null | undefined,
  ): Promise<boolean> {
    const tokenId = (await verifyToken(token, this.database))?.id
    if (!tokenId) {
      return false
    }
    return Boolean(
      await this.database('ChatDialogue').where({ id, tokenId }).first('id'),
    )
  }

  private validateId(id: string): void {
    if (!/^[a-f0-9]{48}$/.test(id)) {
      throw new Error('Некорректный идентификатор диалога')
    }
  }

  async listDialogues(): Promise<DialogueIndex[]> {
    const rows = await this.database<{
      id: string
      userId: string | null
      createdAt: Date
      channel: DialogueChannel
    }>('ChatDialogue')
      .select('*')
      .orderBy('createdAt', 'desc')
      .orderBy('id', 'asc')

    return rows.map(({ id, userId, createdAt, channel }) => ({
      channel,
      id,
      userId,
      createdAt: createdAt.toISOString(),
    }))
  }

  async channel(id: string): Promise<DialogueChannel | null> {
    const row = await this.database<{
      id: string
      channel: DialogueChannel
    }>('ChatDialogue')
      .where({ id })
      .first()

    return row?.channel ?? null
  }

  async appendFeedback(
    id: string,
    content: string,
    userId?: string,
  ): Promise<boolean> {
    return this.database.transaction(async (trx) => {
      await lockDatabaseWrite(trx, `chat:${id}`)
      const storage = new ChatStorage(trx)
      if ((await storage.channel(id)) !== 'feedback') {
        throw new Error('Токен не предназначен для формы обратной связи.')
      }
      const existing = (await storage.read(id)).find(
        (message) => message.id === 'feedback',
      )

      if (existing) {
        if (existing.content !== content) {
          throw new Error('Для нового сообщения откройте форму заново.')
        }
        return false
      }
      await storage.append(id, {
        id: 'feedback',
        userId,
        role: 'user',
        content,
        createdAt: new Date().toISOString(),
        success: true,
      })
      return true
    })
  }

  async listMessages(): Promise<MessageIndex[]> {
    const rows = await this.database<MessageRow>('ChatMessage')
      .select('chatDialogueId', 'userId', 'payload')
      .where({ indexed: 1 })
      .orderBy('sequence')

    return rows.map(({ chatDialogueId, userId, payload }) => {
      const message = JSON.parse(payload) as StoredMessage
      return {
        chatDialogueId,
        userId,
        id: message.id,
        pageUrl: message.pageUrl,
        role: message.role,
        createdAt: message.createdAt,
        usage: message.usage,
        success: message.success,
        status:
          message.success === true
            ? 'success'
            : message.success === false
              ? 'error'
              : 'unknown',
      }
    })
  }

  async append(id: string, message: StoredMessage): Promise<void> {
    this.validateId(id)
    if (
      !/^[a-zA-Z0-9_.:-]{1,256}$/.test(message.id) ||
      !/^\d{4}-\d{2}-\d{2}T[0-9:.]+Z$/.test(message.createdAt) ||
      !Number.isFinite(Date.parse(message.createdAt)) ||
      !['user', 'assistant', 'tool_call', 'tool'].includes(message.role)
    ) {
      throw new Error('Некорректные метаданные сообщения')
    }
    await this.database('ChatDialogue')
      .insert({ id, userId: message.userId ?? null, createdAt: new Date() })
      .onConflict('id')
      .ignore()
    await this.database('ChatMessage').insert({
      chatDialogueId: id,
      userId: message.userId ?? null,
      id: message.id,
      role: message.role,
      indexed: message.role === 'user' || message.role === 'assistant' ? 1 : 0,
      payload: JSON.stringify(message),
    })
  }

  async appendUserMessage(
    id: string,
    message: StoredMessage,
  ): Promise<{ channel: DialogueChannel | null; previous: Message | null }> {
    if (message.role !== 'user') {
      throw new Error('Expected an incoming user message')
    }
    return this.database.transaction(async (trx) => {
      await lockDatabaseWrite(trx, `chat:${id}`)
      const storage = new ChatStorage(trx)
      // Write first to acquire the SQLite writer lock before reading history.
      await storage.append(id, message)
      const previous = await trx<MessageRow>('ChatMessage')
        .select('payload')
        .where({ chatDialogueId: id })
        .orderBy('sequence', 'desc')
        .offset(1)
        .first()

      return {
        channel: await storage.channel(id),
        previous: previous ? (JSON.parse(previous.payload) as Message) : null,
      }
    })
  }

  async read(id: string): Promise<Message[]> {
    this.validateId(id)
    const rows = await this.database<MessageRow>('ChatMessage')
      .select('payload', 'userId')
      .where({ chatDialogueId: id })
      .orderBy('sequence')

    return rows.map(({ payload, userId }) => ({
      ...(JSON.parse(payload) as Message),
      ...(userId ? { userId } : {}),
    }))
  }

  async save(id: string, messages: Message[]): Promise<void> {
    this.validateId(id)
    await this.database.transaction(async (trx) => {
      await lockDatabaseWrite(trx, `chat:${id}`)
      await trx('ChatDialogue')
        .insert({ id, createdAt: new Date() })
        .onConflict('id')
        .ignore()
      await trx('ChatMessage').where({ chatDialogueId: id }).delete()
      for (const message of messages) {
        await trx('ChatMessage').insert({
          chatDialogueId: id,
          userId: message.userId ?? null,
          id: message.id ?? null,
          role: message.role,
          indexed:
            message.id &&
            message.createdAt &&
            (message.role === 'user' || message.role === 'assistant')
              ? 1
              : 0,
          payload: JSON.stringify(message),
        })
      }
    })
  }
}

export const chatStorage: ChatStorage = new ChatStorage()
