import { createToken } from '../types/User/helpers/auth'
import { requireDialogue } from '../../chat/testing/requireDialogue'
import * as auth from '../types/User/helpers/auth'
import { createRequire } from 'node:module'
import { createDatabase, migrateDatabase } from '../../database'
import { expect, it, vi } from 'vitest'
import { schema } from '../index'
import { chatStorage, ChatStorage } from '../../chat/storage'

const { graphql } = createRequire(import.meta.url)(
  'graphql',
) as typeof import('graphql')

it('выдаёт гостевой токен через GraphQL с сохранением в БД', async () => {
  const database = createDatabase()
  await migrateDatabase(database)
  const storage = new ChatStorage(database)

  try {
    const result = await graphql({
      schema,
      source: 'mutation { createAccessToken }',
      contextValue: { currentUser: null, db: database },
    })

    expect(result.errors).toBeUndefined()
    const token = result.data?.createAccessToken as string
    expect(await auth.verifyToken(token, database)).toMatchObject({
      userId: null,
    })
    expect(await auth.authenticate(token, database)).toBeNull()
    expect(await database('User')).toEqual([])
    expect(await storage.listDialogues()).toEqual([])
  } finally {
    await database.destroy()
  }
})

it('возвращает GraphQL-ошибку без внутренних путей хранилища', async () => {
  const issue = vi
    .spyOn(auth, 'createToken')
    .mockRejectedValue(new Error('EACCES /private/path'))

  try {
    const result = await graphql({
      schema,
      source: 'mutation { createAccessToken }',
      contextValue: { currentUser: null },
    })

    expect(result.errors?.[0].message).toBe(
      'Не удалось получить доступ к сайту',
    )
    expect(result.data).toBeNull()
  } finally {
    issue.mockRestore()
  }
})

it('закрывает индекс и отдельные сообщения для гостей и обычных пользователей', async () => {
  const dialogues = vi.spyOn(chatStorage, 'listDialogues')
  const list = vi.spyOn(chatStorage, 'listMessages')
  const read = vi.spyOn(chatStorage, 'read')
  try {
    for (const currentUser of [null, { sudo: false }]) {
      for (const source of [
        '{ chatMessageIndexes { id } }',
        '{ chatDialogues { id createdAt } }',
        '{ chatMessage(chatDialogueId:"test", messageId:"test") { content } }',
      ]) {
        const result = await graphql({
          schema,
          source,
          contextValue: { currentUser },
        })

        expect(result.errors?.[0].message).toBe('Доступ запрещён')
      }
    }
    expect(dialogues).not.toHaveBeenCalled()
    expect(list).not.toHaveBeenCalled()
    expect(read).not.toHaveBeenCalled()
  } finally {
    dialogues.mockRestore()
    list.mockRestore()
    read.mockRestore()
  }
})

it('выдаёт диалог только судо или владельцу проверенного токена', async () => {
  const database = createDatabase()
  await migrateDatabase(database)
  const storage = new ChatStorage(database)
  const token = await createToken(null, storage.database)
  const other = await createToken(null, storage.database)
  const chatDialogueId = await requireDialogue(storage, token)
  const message = {
    id: 'user-test',
    createdAt: new Date().toISOString(),
    role: 'user' as const,
    content: 'Личное сообщение',
  }

  await storage.append(chatDialogueId, message)
  const read = vi
    .spyOn(chatStorage, 'read')
    .mockImplementation((id) => storage.read(id))

  const verify = vi
    .spyOn(chatStorage, 'hasAccess')
    .mockImplementation((id, value) => storage.hasAccess(id, value))

  const list = vi
    .spyOn(chatStorage, 'listMessages')
    .mockImplementation(() => storage.listMessages())

  const source =
    'query($chatDialogueId:String!,$token:String){chatMessages(chatDialogueId:$chatDialogueId,token:$token){id content createdAt}}'

  try {
    for (const access of [undefined, other, `${token}bad`]) {
      const result = await graphql({
        schema,
        source,
        variableValues: { chatDialogueId, token: access },
        contextValue: { currentUser: null, req: { headers: {} } },
      })

      expect(result.errors?.[0].message).toBe('Доступ запрещён')
    }
    expect(read).not.toHaveBeenCalled()
    for (const contextValue of [
      { currentUser: { sudo: true }, req: { headers: {} } },
      {
        currentUser: null,
        req: { headers: { 'access-token': token } },
      },
    ]) {
      const result = await graphql({
        schema,
        source,
        variableValues: { chatDialogueId },
        contextValue,
      })

      expect(result.errors).toBeUndefined()
      expect(result.data?.chatMessages).toEqual([
        {
          id: message.id,
          content: message.content,
          createdAt: message.createdAt,
        },
      ])
    }
    const own = await graphql({
      schema,
      source,
      variableValues: { chatDialogueId, token },
      contextValue: { currentUser: null, req: { headers: {} } },
    })

    expect(own.errors).toBeUndefined()
    const admin = await graphql({
      schema,
      source:
        'query($chatDialogueId:String!){chatMessageIndexes{id chatDialogueId} chatMessage(chatDialogueId:$chatDialogueId,messageId:"user-test"){content}}',
      variableValues: { chatDialogueId },
      contextValue: { currentUser: { sudo: true } },
    })

    expect(admin.errors).toBeUndefined()
    expect(admin.data?.chatMessageIndexes).toEqual([
      { id: 'user-test', chatDialogueId },
    ])
    expect(admin.data?.chatMessage).toEqual({ content: message.content })
    await expect(storage.read('../private')).rejects.toThrow(
      'Некорректный идентификатор диалога',
    )
  } finally {
    read.mockRestore()
    verify.mockRestore()
    list.mockRestore()
    await database.destroy()
  }
})

it('shows tool logs only in the administrator dialogue', async () => {
  const read = vi.spyOn(chatStorage, 'read').mockResolvedValue([
    { role: 'user', content: 'Search' },
    { role: 'tool_call', content: 'Arguments and reasoning' },
    { role: 'tool', content: 'API result' },
    { role: 'assistant', content: 'Answer' },
  ])

  const verify = vi.spyOn(chatStorage, 'hasAccess').mockResolvedValue(true)
  try {
    for (const sudo of [true, false]) {
      const result = await graphql({
        schema,
        source:
          '{ chatMessages(chatDialogueId: "chat", token: "token") { role } }',
        contextValue: {
          currentUser: sudo ? { sudo } : null,
          req: { headers: {} },
        },
      })

      expect(result.errors).toBeUndefined()
      expect(result.data?.chatMessages).toEqual(
        (sudo
          ? ['user', 'tool_call', 'tool', 'assistant']
          : ['user', 'assistant']
        ).map((role) => ({ role })),
      )
    }
  } finally {
    read.mockRestore()
    verify.mockRestore()
  }
})

it('возвращает сохранённые токены из БД и сообщений, сохраняя нули и отсутствие данных', async () => {
  const usage = { inputTokens: 120, cachedTokens: 0, outputTokens: 15 }
  const database = createDatabase()
  await migrateDatabase(database)
  const storage = new ChatStorage(database)
  const token = await createToken(null, storage.database)
  const chatDialogueId = await requireDialogue(storage, token)
  await storage.append(chatDialogueId, {
    id: 'old',
    role: 'user',
    content: 'Вопрос',
    createdAt: new Date().toISOString(),
  })
  await storage.append(chatDialogueId, {
    id: 'answer',
    role: 'assistant',
    content: 'Ответ',
    createdAt: new Date().toISOString(),
    usage,
  })
  const read = vi
    .spyOn(chatStorage, 'read')
    .mockImplementation((id) => storage.read(id))

  const list = vi
    .spyOn(chatStorage, 'listMessages')
    .mockImplementation(() => storage.listMessages())

  try {
    const result = await graphql({
      schema,
      source: `query($chatDialogueId: String!) {
        chatMessageIndexes { usage { inputTokens cachedTokens outputTokens } }
        chatMessage(chatDialogueId: $chatDialogueId, messageId: "answer") { usage { inputTokens cachedTokens outputTokens } }
        chatMessages(chatDialogueId: $chatDialogueId) { usage { inputTokens cachedTokens outputTokens } }
      }`,
      variableValues: { chatDialogueId },
      contextValue: { currentUser: { sudo: true } },
    })

    expect(result.errors).toBeUndefined()
    expect(result.data?.chatMessageIndexes).toEqual([
      { usage: null },
      { usage },
    ])
    expect(result.data?.chatMessages).toEqual([{ usage: null }, { usage }])
    expect(result.data?.chatMessage).toEqual({ usage })
  } finally {
    read.mockRestore()
    list.mockRestore()
    await database.destroy()
  }
})

it('returns the dialogue index for administrators', async () => {
  const entries = [
    {
      id: 'a'.repeat(48),
      userId: null,
      createdAt: '2026-10-17T12:00:00.000Z',
      channel: 'chat' as const,
    },
  ]

  const list = vi.spyOn(chatStorage, 'listDialogues').mockResolvedValue(entries)
  const read = vi.spyOn(chatStorage, 'read')
  try {
    const result = await graphql({
      schema,
      source: '{ chatDialogues { id userId createdAt channel } }',
      contextValue: { currentUser: { sudo: true } },
    })

    expect(result.errors).toBeUndefined()
    expect(result.data?.chatDialogues).toEqual(entries)
    expect(read).not.toHaveBeenCalled()
    expect(list).toHaveBeenCalledOnce()
  } finally {
    list.mockRestore()
    read.mockRestore()
  }
})

it('creates feedback channels and exposes them to administrators', async () => {
  const database = createDatabase()
  await migrateDatabase(database)
  const storage = new ChatStorage(database)

  const list = vi
    .spyOn(chatStorage, 'listDialogues')
    .mockImplementation(() => storage.listDialogues())

  try {
    const created = await graphql({
      schema,
      source: 'mutation { createAccessToken }',
      contextValue: { currentUser: null, db: database },
    })

    expect(created.errors).toBeUndefined()
    const token = created.data?.createAccessToken as string
    const id = await storage.resolveDialogue(
      token,
      undefined,
      'feedback',
      'request',
    )

    if (!id) {
      throw new Error('Диалог не создан')
    }
    expect(await storage.channel(id)).toBe('feedback')
    const result = await graphql({
      schema,
      source: '{ chatDialogues { id channel } }',
      contextValue: { currentUser: { sudo: true } },
    })

    expect(result.errors).toBeUndefined()
    expect(result.data?.chatDialogues).toEqual([
      expect.objectContaining({ channel: 'feedback' }),
    ])
    const invalid = await graphql({
      schema,
      source: 'mutation { createAccessToken(data: { channel: unknown }) }',
    })

    expect(invalid.errors).toBeDefined()
  } finally {
    list.mockRestore()
    await database.destroy()
  }
})
