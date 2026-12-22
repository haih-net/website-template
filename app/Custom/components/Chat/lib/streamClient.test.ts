// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import React from 'react'
import { act, cleanup, renderHook } from '@testing-library/react'
import { ApolloProvider } from '@apollo/client/react'
import createApolloClient from 'app/gql/apolloClient/createApolloClient'
import { useCreateAccessTokenMutation } from 'app/gql/generated'
import type { CreateAccessTokenMutationFn } from 'app/gql/generated'
import {
  sendMessageStream as sendStream,
  isCodexChat,
  type StreamCallbacks,
} from './streamClient'
import { ACCESS_TOKEN } from '../../AccessToken/helpers/withAccessToken'
import { apolloErrorReporter } from 'app/gql/apolloClient/createApolloClient/errorReporting'

let createAccessToken: CreateAccessTokenMutationFn
beforeEach(() => {
  localStorage.clear()
  const client = createApolloClient({ withWs: false })
  const wrapper: React.FC<React.PropsWithChildren> = ({ children }) =>
    React.createElement(ApolloProvider, { client, children })

  const { result } = renderHook(useCreateAccessTokenMutation, { wrapper })
  expect(result.current[1].called).toBe(false)
  createAccessToken = result.current[0]
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function sendMessageStream(
  message: string,
  session: string,
  callbacks: StreamCallbacks,
  signal?: AbortSignal,
  stream = true,
): Promise<void> {
  await act(async () => {
    await sendStream(
      message,
      session,
      callbacks,
      createAccessToken,
      signal,
      stream,
    )
  })
}

it('получает и сохраняет токен до сообщения, затем повторно использует его', async () => {
  const fetchMock = vi.fn(
    async (url: string, options?: RequestInit): Promise<Response> => {
      if (new URL(url, window.location.origin).pathname === '/api/') {
        expect(JSON.parse(options?.body as string).operationName).toBe(
          'createAccessToken',
        )
        return Response.json({ data: { createAccessToken: 'signed-token' } })
      }
      expect(localStorage.getItem(ACCESS_TOKEN)).toBe('signed-token')
      expect(options?.headers).toMatchObject({
        'access-token': 'signed-token',
      })
      expect(JSON.parse(options?.body as string)).toEqual({
        message: 'Вопрос',
        stream: true,
      })
      return new Response('data: [DONE]\n\n', {
        headers: { 'Content-Type': 'text/event-stream' },
      })
    },
  )

  vi.stubGlobal('fetch', fetchMock)
  const callbacks = { onChunk: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
  expect(fetchMock).not.toHaveBeenCalled()
  await sendMessageStream('Вопрос', 'statistics-session', callbacks)
  await sendMessageStream('Вопрос', 'statistics-session', callbacks)
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    `${window.location.origin}/api/`,
    isCodexChat ? '/api/codex' : '/api/chat',
    isCodexChat ? '/api/codex' : '/api/chat',
  ])
  expect(callbacks.onDone).toHaveBeenCalledTimes(2)
  expect(callbacks.onError).not.toHaveBeenCalled()
})

it('не отправляет сообщение при ошибке выдачи токена', async () => {
  const log = vi
    .spyOn(apolloErrorReporter, 'error')
    .mockImplementation(() => undefined)

  const fetchMock = vi
    .fn()
    .mockImplementation(async () => new Response(null, { status: 503 }))

  vi.stubGlobal('fetch', fetchMock)
  const callbacks = { onChunk: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
  await sendMessageStream('Вопрос', 'session', callbacks)
  expect(fetchMock).toHaveBeenCalledTimes(3)
  expect(callbacks.onError).toHaveBeenCalledOnce()
  expect(log).toHaveBeenCalledWith(
    '[Server error]: Response not successful: Received status code 503',
  )
  expect(callbacks.onDone).not.toHaveBeenCalled()
})

it('does not refresh on an unrelated HTTP 401', async () => {
  localStorage.setItem(ACCESS_TOKEN, 'invalid')
  const fetchMock = vi
    .fn()
    .mockResolvedValue(new Response(null, { status: 401 }))

  vi.stubGlobal('fetch', fetchMock)
  const callbacks = { onChunk: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
  await sendMessageStream('Вопрос', 'session', callbacks)
  expect(localStorage.getItem(ACCESS_TOKEN)).toBe('invalid')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(callbacks.onError).toHaveBeenCalledOnce()
})

it('не отправляет сообщение при GraphQL-ошибке с HTTP 200', async () => {
  const log = vi
    .spyOn(apolloErrorReporter, 'error')
    .mockImplementation(() => undefined)

  const fetchMock = vi
    .fn()
    .mockImplementation(async () =>
      Response.json({ data: null, errors: [{ message: 'Ошибка хранилища' }] }),
    )

  vi.stubGlobal('fetch', fetchMock)
  const callbacks = { onChunk: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
  await sendMessageStream('Вопрос', 'session', callbacks)
  expect(fetchMock).toHaveBeenCalledTimes(3)
  expect(localStorage.getItem(ACCESS_TOKEN)).toBeNull()
  expect(callbacks.onError).toHaveBeenCalledOnce()
  expect(log).toHaveBeenCalledWith(
    '[GraphQL error]: Message: Ошибка хранилища, Location: undefined, Path: undefined',
  )
  expect(callbacks.onDone).not.toHaveBeenCalled()
})

it('sends the current page URL on every message after client-side navigation', async () => {
  localStorage.setItem(ACCESS_TOKEN, 'signed-token')
  const originalUrl = window.location.href
  const pages: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, options: RequestInit) => {
      pages.push(new Headers(options.headers).get('X-Chat-Page-Url') ?? '')
      return new Response('data: [DONE]\n\n', {
        headers: { 'Content-Type': 'text/event-stream' },
      })
    }),
  )
  const callbacks = { onChunk: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
  try {
    for (const path of [
      '/city/kirov/bath?tab=reviews#form',
      '/map?lat=58&lng=49',
    ]) {
      history.pushState({}, '', path)
      await sendMessageStream('This page', 'session', callbacks)
      expect(pages.at(-1)).toBe(window.location.href)
    }
    expect(pages[0]).not.toBe(pages[1])
    expect(callbacks.onError).not.toHaveBeenCalled()
  } finally {
    history.replaceState({}, '', originalUrl)
  }
})

it.each([true, false])(
  'доставляет ответ и передаёт режим stream=%s',
  async (stream) => {
    localStorage.setItem(ACCESS_TOKEN, 'signed-token')
    const controller = new AbortController()
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, options: RequestInit) => {
        expect(JSON.parse(options.body as string)).toEqual({
          message: 'Вопрос',
          stream,
        })
        expect(new Headers(options.headers).get('Accept')).toBe(
          stream ? 'text/event-stream' : 'application/json',
        )
        expect(options.signal).toBe(controller.signal)
        return stream
          ? new Response(
              'data: {"choices":[{"delta":{"content":"Ответ"}}]}\n\ndata: [DONE]\n\n',
              { headers: { 'Content-Type': 'text/event-stream' } },
            )
          : Response.json({
              id: 'answer',
              success: true,
              content: 'Ответ',
              usage: {},
            })
      }),
    )
    const callbacks = { onChunk: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
    await sendMessageStream(
      'Вопрос',
      'session',
      callbacks,
      controller.signal,
      stream,
    )
    expect(callbacks.onChunk).toHaveBeenCalledExactlyOnceWith('Ответ')
    expect(callbacks.onDone).toHaveBeenCalledOnce()
    expect(callbacks.onError).not.toHaveBeenCalled()
  },
)

it.each([true, false])(
  'сообщает об ошибке ответа в режиме stream=%s',
  async (stream) => {
    localStorage.setItem(ACCESS_TOKEN, 'signed-token')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        stream
          ? new Response('data: {"error":{"message":"Ошибка"}}\n\n', {
              headers: { 'Content-Type': 'text/event-stream' },
            })
          : Response.json({ success: false, error: 'Ошибка' }),
      ),
    )
    const callbacks = { onChunk: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
    await sendMessageStream('Вопрос', 'session', callbacks, undefined, stream)
    expect(callbacks.onChunk).not.toHaveBeenCalled()
    expect(callbacks.onDone).not.toHaveBeenCalled()
    expect(callbacks.onError).toHaveBeenCalledOnce()
  },
)

it.each([false, true])(
  'показывает исходную ошибку чата, поток: %s',
  async (stream) => {
    localStorage.setItem(ACCESS_TOKEN, 'signed-token')
    const message = 'Недействительный токен чата'
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(Response.json({ error: message }, { status: 401 })),
    )
    const callbacks = { onChunk: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
    await sendMessageStream('Вопрос', 'session', callbacks, undefined, stream)
    expect(callbacks.onError).toHaveBeenCalledWith(
      expect.objectContaining({ message }),
    )
    expect(callbacks.onDone).not.toHaveBeenCalled()
  },
)

it.each([false, true])(
  'восстанавливает доступ за три попытки, постоянный отказ=%s',
  async (failsAgain) => {
    localStorage.setItem(ACCESS_TOKEN, 'old-token')
    localStorage.setItem('token', 'user-jwt')
    const invalid = () =>
      Response.json(
        { error: 'Invalid dialogue token', code: 'INVALID_ACCESS_TOKEN' },
        { status: 401 },
      )

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(invalid())
      .mockResolvedValueOnce(
        Response.json({ data: { createAccessToken: 'new-token' } }),
      )
      .mockResolvedValueOnce(
        failsAgain
          ? invalid()
          : new Response(
              'data: {"choices":[{"delta":{"content":"Profile"}}]}\n\ndata: [DONE]\n\n',
              { headers: { 'Content-Type': 'text/event-stream' } },
            ),
      )

    if (failsAgain) {
      fetchMock
        .mockResolvedValueOnce(
          Response.json({ data: { createAccessToken: 'third-token' } }),
        )
        .mockResolvedValueOnce(invalid())
    }
    vi.stubGlobal('fetch', fetchMock)
    const callbacks = { onChunk: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
    await sendMessageStream('My profile', 'session', callbacks)
    expect(fetchMock).toHaveBeenCalledTimes(failsAgain ? 5 : 3)
    for (const [index, token] of [
      [0, 'old-token'],
      [2, 'new-token'],
    ] as const) {
      expect(fetchMock.mock.calls[index][1].headers).toMatchObject({
        'access-token': token,
        Authorization: 'Bearer user-jwt',
      })
      expect(JSON.parse(fetchMock.mock.calls[index][1].body)).toEqual({
        message: 'My profile',
        stream: true,
      })
    }
    expect(localStorage.getItem('token')).toBe('user-jwt')
    expect(localStorage.getItem(ACCESS_TOKEN)).toBe(
      failsAgain ? null : 'new-token',
    )
    expect(callbacks.onError).toHaveBeenCalledTimes(failsAgain ? 1 : 0)
    expect(callbacks.onDone).toHaveBeenCalledTimes(failsAgain ? 0 : 1)
  },
)

it('использует тот же доступ в режиме Codex и восстанавливает его после отказа', async () => {
  vi.stubEnv('VITE_CHAT_AGENT', 'codex')
  vi.resetModules()
  try {
    const { sendMessageStream: sendCodex } = await import('./streamClient')
    localStorage.setItem(ACCESS_TOKEN, 'old')
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json(
          { code: 'INVALID_ACCESS_TOKEN', error: 'Отказ' },
          { status: 401 },
        ),
      )
      .mockResolvedValueOnce(
        Response.json({ data: { createAccessToken: 'shared' } }),
      )
      .mockResolvedValueOnce(
        new Response('data: [DONE]\n\n', {
          headers: { 'Content-Type': 'text/event-stream' },
        }),
      )

    vi.stubGlobal('fetch', fetchMock)
    const callbacks = { onChunk: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
    await act(async () => {
      await sendCodex('Привет', 'session', callbacks, createAccessToken)
    })
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/codex',
      `${window.location.origin}/api/`,
      '/api/codex',
    ])
    expect(localStorage.getItem(ACCESS_TOKEN)).toBe('shared')
    expect(callbacks.onDone).toHaveBeenCalledOnce()
    expect(callbacks.onError).not.toHaveBeenCalled()
  } finally {
    vi.unstubAllEnvs()
    vi.resetModules()
  }
})

it('передаёт детали ошибки сервера: статус, этап и идентификатор ответа', async () => {
  localStorage.setItem(ACCESS_TOKEN, 'signed-token')
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json(
        {
          success: false,
          error: 'Insufficient credits',
          stage: 'provider_request',
          id: 'answer-7',
        },
        { status: 502 },
      ),
    ),
  )
  const callbacks = { onChunk: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
  await sendMessageStream('Вопрос', 'session', callbacks)
  expect(callbacks.onError).toHaveBeenCalledWith(
    expect.objectContaining({
      message: 'Insufficient credits',
      details: {
        message: 'Insufficient credits',
        side: 'server',
        status: 502,
        stage: 'provider_request',
        answerId: 'answer-7',
      },
    }),
  )
  expect(callbacks.onDone).not.toHaveBeenCalled()
})

it('отличает обрыв соединения от ответа сервера', async () => {
  localStorage.setItem(ACCESS_TOKEN, 'signed-token')
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
  )
  const callbacks = { onChunk: vi.fn(), onDone: vi.fn(), onError: vi.fn() }
  await sendMessageStream('Вопрос', 'session', callbacks)
  expect(callbacks.onError).toHaveBeenCalledWith(
    expect.objectContaining({
      message: 'Не удалось соединиться с сервером',
      details: {
        message: 'Не удалось соединиться с сервером',
        side: 'transport',
        detail: 'Failed to fetch',
      },
    }),
  )
})
