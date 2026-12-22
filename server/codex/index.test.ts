import { createToken } from '../schema/types/User/helpers/auth'
import type { UserRecord } from '../schema/types/User/interfaces'
import { createDatabase, migrateDatabase } from '../database'
import { ChatStorage } from '../chat/storage'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import express from 'express'
import { createServer, type Server } from 'node:http'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WebSocketServer, type WebSocket } from 'ws'
import { setupCodexChat } from './index'
import { errorReporter } from '../errorLogging'

let storage: ChatStorage
let appServer: Server
let rpc: WebSocketServer
let directory: string
let base: string
let connections = 0
let maximumConnections = 0
let openConnections = 0
let sequence = 0
let resumeError: 'missing' | 'other' | undefined
const turnInputs: string[] = []
const resumedThreads: string[] = []
const methods: string[] = []
const previous = { ...process.env }

beforeEach(async () => {
  const database = createDatabase()
  await migrateDatabase(database)
  storage = new ChatStorage(database)
  directory = await mkdtemp(join(tmpdir(), 'codex-chat-test-'))
  await writeFile(join(directory, 'secret'), 'codex-test-secret')
  process.env.CODEX_TRANSPORT_TOKEN_FILE = join(directory, 'secret')
  process.env.CODEX_SESSION_DIRECTORY = join(directory, 'sessions')
  connections = 0
  maximumConnections = 0
  openConnections = 0
  methods.length = 0
  resumeError = undefined
  turnInputs.length = 0
  resumedThreads.length = 0
  rpc = new WebSocketServer({ port: 0, host: '127.0.0.1' })
  await new Promise<void>((resolve) => rpc.once('listening', resolve))
  const address = rpc.address()
  if (!address || typeof address === 'string') {
    throw new Error('Неожиданный адрес')
  }
  process.env.CODEX_SERVER_URL = `ws://127.0.0.1:${address.port}`
  rpc.on('connection', (socket: WebSocket) => {
    connections += 1
    maximumConnections = Math.max(maximumConnections, ++openConnections)
    socket.on('close', () => {
      openConnections -= 1
    })
    socket.on('message', (raw) => {
      const request = JSON.parse(raw.toString()) as {
        id?: number
        method: string
        params?: { threadId?: string; input?: { text: string }[] }
      }

      if (request.id === undefined) {
        return
      }
      methods.push(request.method)
      if (request.method === 'thread/resume') {
        resumedThreads.push(request.params?.threadId ?? '')
        if (resumeError) {
          socket.send(
            JSON.stringify({
              id: request.id,
              error: {
                code: -32600,
                message:
                  resumeError === 'missing'
                    ? `no rollout found for thread id ${request.params?.threadId}`
                    : 'Codex unavailable',
              },
            }),
          )
          return
        }
      }
      if (request.method === 'thread/start') {
        socket.send(
          JSON.stringify({
            id: request.id,
            result: { thread: { id: `thread-${++sequence}` } },
          }),
        )
      } else if (request.method === 'turn/start') {
        turnInputs.push(
          request.params?.input?.map(({ text }) => text).join('') ?? '',
        )
        const threadId = request.params?.threadId
        const turn = { id: `turn-${++sequence}`, status: 'completed' }
        socket.send(JSON.stringify({ id: request.id, result: { turn } }))
        setTimeout(() => {
          for (const [method, params] of [
            [
              'item/started',
              {
                item: {
                  id: 'tool-1',
                  type: 'mcpToolCall',
                  status: 'inProgress',
                },
              },
            ],
            [
              'item/mcpToolCall/progress',
              { itemId: 'tool-1', message: 'Обработка' },
            ],
            [
              'item/completed',
              {
                item: {
                  id: 'tool-1',
                  type: 'mcpToolCall',
                  status: 'completed',
                },
              },
            ],
            ['item/agentMessage/delta', { delta: 'Ответ' }],
            ['turn/completed', { turn }],
          ] as const) {
            socket.send(
              JSON.stringify({ method, params: { threadId, ...params } }),
            )
          }
        }, 50)
      } else {
        socket.send(JSON.stringify({ id: request.id, result: {} }))
      }
    })
  })
  const app = express()
  setupCodexChat(app, storage)
  appServer = createServer(app)
  await new Promise<void>((resolve) =>
    appServer.listen(0, '127.0.0.1', resolve),
  )
  const appAddress = appServer.address()
  if (!appAddress || typeof appAddress === 'string') {
    throw new Error('Неожиданный адрес')
  }
  base = `http://127.0.0.1:${appAddress.port}/api/codex`
})

afterEach(async () => {
  appServer.closeAllConnections()
  await new Promise<void>((resolve) => appServer.close(() => resolve()))
  for (const client of rpc.clients) {
    client.terminate()
  }
  await new Promise<void>((resolve) => rpc.close(() => resolve()))
  for (const key of [
    'CODEX_SERVER_URL',
    'CODEX_TRANSPORT_TOKEN_FILE',
    'CODEX_SESSION_DIRECTORY',
  ]) {
    if (previous[key] === undefined) {
      delete process.env[key]
    } else {
      process.env[key] = previous[key]
    }
  }
  await rm(directory, { recursive: true, force: true })
  await storage.database.destroy()
  vi.unstubAllEnvs()
})

async function token(): Promise<string> {
  return createToken(null, storage.database)
}

function send(value: string, pageUrl = ''): Promise<Response> {
  return fetch(base, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'access-token': value,
      'X-Chat-Page-Url': pageUrl,
    },
    body: JSON.stringify({ message: 'Привет' }),
  })
}

it('не открывает соединение при выдаче токена; передаёт события и закрывает соединения после параллельных запросов', async () => {
  const a = await token()
  const b = await token()
  expect(connections).toBe(0)
  const [first, second] = await Promise.all([send(a), send(b)])
  expect((await send(a)).status).toBe(409)
  const [firstBody, secondBody] = await Promise.all([
    first.text(),
    second.text(),
  ])

  expect(firstBody).toContain('item/mcpToolCall/progress')
  expect(firstBody).toContain('Ответ')
  expect(firstBody).toContain('[DONE]')
  expect(secondBody).toContain('[DONE]')
  expect(maximumConnections).toBe(2)
  await expect.poll(() => openConnections).toBe(0)
  const continued = await send(a)
  expect(await continued.text()).toContain('[DONE]')
  expect(methods.filter((method) => method === 'thread/start')).toHaveLength(2)
  expect(methods.filter((method) => method === 'thread/resume')).toHaveLength(1)
  expect(connections).toBe(3)
  await expect.poll(() => openConnections).toBe(0)
})

it.each(['guest', 'user', 'invalid-user-token'] as const)(
  'учитывает Codex в общей истории: %s',
  async (kind) => {
    vi.stubEnv('JWT_SECRET', 'codex-user-auth-test')
    const accessToken = await token()
    let authorization: string | undefined
    if (kind === 'user') {
      const [user] = await storage
        .database<UserRecord>('User')
        .insert({ id: 'visitor' })
        .returning('*')

      authorization = `Bearer ${await createToken(user, storage.database)}`
    } else if (kind === 'invalid-user-token') {
      authorization = 'Bearer invalid'
    }
    const response = await fetch(base, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'access-token': accessToken,
        ...(authorization ? { Authorization: authorization } : {}),
      },
      body: JSON.stringify({ message: 'Вопрос', stream: false }),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      success: true,
      content: 'Ответ',
    })
    const id = await storage.resolveDialogue(accessToken)
    const userId = kind === 'user' ? 'visitor' : null
    expect(
      await storage.database('ChatDialogue').where({ id }).first('userId'),
    ).toEqual({ userId })
    expect(
      await storage
        .database('ChatMessage')
        .where({ chatDialogueId: id })
        .orderBy('sequence')
        .select('role', 'userId'),
    ).toEqual([
      { role: 'user', userId },
      { role: 'assistant', userId },
    ])
    expect(
      await storage.database('CodexDialog').where({ chatDialogueId: id }),
    ).toHaveLength(1)
  },
)

it('отклоняет неверный общий токен до записи сообщений и подключения к Codex', async () => {
  const response = await send('invalid')
  expect(response.status).toBe(401)
  expect(await response.json()).toMatchObject({ code: 'INVALID_ACCESS_TOKEN' })
  expect(await storage.listDialogues()).toEqual([])
  expect(await storage.listMessages()).toEqual([])
  expect(connections).toBe(0)
})

it('восстанавливает отсутствующий rollout из истории и сохраняет новый thread для следующего запроса', async () => {
  const accessToken = await token()
  await (await send(accessToken, 'https://example.test/product/cream')).text()
  const chatDialogueId = await storage.resolveDialogue(accessToken)
  if (!chatDialogueId) {
    throw new Error('Диалог не найден')
  }
  const original = await storage
    .database('CodexDialog')
    .where({ chatDialogueId })
    .first()

  resumeError = 'missing'
  const response = await send(accessToken)
  const body = await response.text()
  expect(body).toContain('Ответ')
  expect(body).toContain('[DONE]')
  expect(body).not.toContain('no rollout found')
  const recovered = await storage
    .database('CodexDialog')
    .where({ chatDialogueId })
    .first()

  expect(recovered.threadId).not.toBe(original.threadId)
  expect(turnInputs[1]).toContain('https://example.test/product/cream')
  expect(turnInputs[1]).toContain('"role":"assistant","content":"Ответ"')
  expect(turnInputs[1].match(/"role":"user"/g)).toHaveLength(1)
  expect(
    (await storage.read(chatDialogueId)).filter(({ role }) => role === 'user'),
  ).toHaveLength(2)
  resumeError = undefined
  await (await send(accessToken)).text()
  expect(resumedThreads).toEqual([original.threadId, recovered.threadId])
  expect(methods.filter((method) => method === 'thread/start')).toHaveLength(2)
  expect(methods.filter((method) => method === 'turn/start')).toHaveLength(3)
})

it('не создаёт новый thread при произвольной ошибке resume', async () => {
  const log = vi
    .spyOn(errorReporter, 'error')
    .mockImplementation(() => undefined)

  const accessToken = await token()
  await (await send(accessToken)).text()
  resumeError = 'other'
  expect(await (await send(accessToken)).text()).toContain('Codex unavailable')
  expect(log).toHaveBeenCalledWith(
    '[chat.request.failed]',
    expect.objectContaining({ status: 502, endpoint: 'codex' }),
    expect.any(Error),
  )
  expect(methods.filter((method) => method === 'thread/start')).toHaveLength(1)
  expect(methods.filter((method) => method === 'turn/start')).toHaveLength(1)
})
