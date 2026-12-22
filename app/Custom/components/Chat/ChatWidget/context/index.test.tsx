// @vitest-environment jsdom
import React from 'react'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { ChatProvider, useChatContext } from '.'
import { sendMessageStream } from '../../lib/streamClient'
import { ChatRequestError } from '../../lib/errors'
import { recordStatistics } from 'app/components/Statistics'

const { createAccessToken } = vi.hoisted(() => ({ createAccessToken: vi.fn() }))
vi.mock('app/gql/generated', () => ({
  useCreateAccessTokenMutation: () => [createAccessToken],
}))
vi.mock('../../lib/streamClient', () => ({ sendMessageStream: vi.fn() }))
vi.mock('app/components/Statistics', () => ({
  recordStatistics: vi.fn(),
}))
vi.mock('app/Custom/hooks/useSnackbar', () => ({ useSnackbar: () => null }))
const location = vi.hoisted(() => ({ pathname: '/ai' }))
const viewport = vi.hoisted(() => ({ floating: true }))
vi.mock('react-router', () => ({ useLocation: () => location }))
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <ChatProvider>{children}</ChatProvider>
)

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  location.pathname = '/ai'
  viewport.floating = true
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: viewport.floating,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia
})

it.each(['callback', 'throw', 'partial', 'abort', 'success'])(
  'handles %s and correlates statistics',
  async (mode) => {
    vi.mocked(sendMessageStream).mockImplementation(
      async (_text, _session, callbacks) => {
        if (mode === 'success') {
          callbacks.onChunk('От')
          callbacks.onChunk('вет')
          callbacks.onDone()
          return
        }
        if (mode === 'partial') {
          callbacks.onChunk('Часть ответа')
        }
        const error = new Error('offline')
        if (mode === 'abort') {
          error.name = 'AbortError'
        }
        if (mode === 'throw') {
          throw error
        }
        callbacks.onError(error)
      },
    )
    const { result } = renderHook(useChatContext, { wrapper })
    await act(async () => {
      await result.current.submitMessage('  Вопрос  ')
    })
    expect(recordStatistics).toHaveBeenCalledWith(
      'chat.message.sent',
      expect.objectContaining({
        message: 'Вопрос',
        sessionId: expect.any(String),
      }),
    )
    const failed = !['abort', 'success'].includes(mode)
    expect(recordStatistics).toHaveBeenCalledTimes(mode === 'abort' ? 1 : 2)
    const errorEntries = result.current.messages.filter((m) => m.error)
    expect(errorEntries).toHaveLength(failed ? 1 : 0)
    if (mode === 'success') {
      expect(recordStatistics).toHaveBeenLastCalledWith(
        'chat.message.received',
        expect.objectContaining({
          ...vi.mocked(recordStatistics).mock.calls[0][1],
          response: 'Ответ',
          responseLength: 5,
        }),
      )
      expect(result.current.messages[1].text).toBe('Ответ')
    }
    if (failed) {
      const calls = vi.mocked(recordStatistics).mock.calls
      expect(calls[1][1].messageId).toBe(calls[0][1].messageId)
      // Ошибка добавляется отдельной записью: частичный ответ остаётся на месте.
      expect(result.current.messages).toHaveLength(mode === 'partial' ? 3 : 2)
      expect(result.current.messages.at(-1)?.error).toEqual({
        message: 'offline',
        side: 'client',
      })
      if (mode === 'partial') {
        expect(result.current.messages[1]).toMatchObject({
          text: 'Часть ответа',
          isUser: false,
        })
        expect(result.current.messages[1].error).toBeUndefined()
      }
    }
    expect(result.current.isLoading).toBe(false)
  },
)

it('does not send or log blank messages', async () => {
  const { result } = renderHook(useChatContext, { wrapper })
  await act(async () => {
    await result.current.submitMessage('   ')
  })
  expect(recordStatistics).not.toHaveBeenCalled()
  expect(sendMessageStream).not.toHaveBeenCalled()
})

it.each(['empty', 'duplicate', 'long', 'cancelled', 'error-then-done'])(
  'records completed responses correctly: %s',
  async (mode) => {
    vi.mocked(sendMessageStream).mockImplementation(
      async (_text, _session, callbacks, _createAccessToken, signal) => {
        if (mode !== 'empty') {
          callbacks.onChunk(mode === 'long' ? 'я'.repeat(700) : 'Ответ')
        }
        if (mode === 'cancelled') {
          act(() => result.current.stopStreaming())
          expect(signal?.aborted).toBe(true)
        }
        if (mode === 'error-then-done') {
          callbacks.onError(new Error('offline'))
        }
        callbacks.onDone()
        if (mode === 'duplicate') {
          callbacks.onDone()
        }
      },
    )
    const { result } = renderHook(useChatContext, { wrapper })
    await act(async () => {
      await result.current.submitMessage('Вопрос')
    })
    const responses = vi
      .mocked(recordStatistics)
      .mock.calls.filter(([event]) => event === 'chat.message.received')

    expect(responses).toHaveLength(['duplicate', 'long'].includes(mode) ? 1 : 0)
    if (mode === 'long') {
      expect(responses[0][1]).toMatchObject({
        response: 'я'.repeat(700),
        responseLength: 700,
      })
      expect(result.current.messages[1].text).toHaveLength(700)
    }
  },
)

it('preserves the complete question and error in statistics', async () => {
  const message = 'Вопрос '.repeat(1000)
  const error = 'Ошибка '.repeat(1000)
  vi.mocked(sendMessageStream).mockImplementation(
    async (_text, _session, callbacks) => {
      callbacks.onError(new Error(error))
    },
  )
  const { result } = renderHook(useChatContext, { wrapper })
  await act(async () => {
    await result.current.submitMessage(message)
  })
  expect(recordStatistics).toHaveBeenNthCalledWith(
    1,
    'chat.message.sent',
    expect.objectContaining({ message: message.trim() }),
  )
  expect(recordStatistics).toHaveBeenLastCalledWith(
    'chat.message.error',
    expect.objectContaining({
      message: message.trim(),
      status: 'failed',
      error: expect.objectContaining({ name: 'Error', message: error }),
    }),
  )
})

it('сохраняет ответ и переносит детали серверной ошибки в отдельную запись', async () => {
  vi.mocked(sendMessageStream).mockImplementation(
    async (_text, _session, callbacks) => {
      callbacks.onChunk('Частичный ответ')
      callbacks.onError(
        new ChatRequestError({
          message: 'Insufficient credits',
          side: 'server',
          stage: 'provider_request',
          status: 502,
          answerId: 'answer-1',
        }),
      )
    },
  )
  const { result } = renderHook(useChatContext, { wrapper })
  await act(async () => {
    await result.current.submitMessage('Вопрос')
  })
  expect(result.current.messages.map(({ text }) => text)).toEqual([
    'Вопрос',
    'Частичный ответ',
    'Insufficient credits',
  ])
  expect(result.current.messages[2].error).toEqual({
    message: 'Insufficient credits',
    side: 'server',
    stage: 'provider_request',
    status: 502,
    answerId: 'answer-1',
  })
  expect(recordStatistics).toHaveBeenLastCalledWith(
    'chat.message.error',
    expect.objectContaining({
      error: expect.objectContaining({
        side: 'server',
        stage: 'provider_request',
        status: 502,
        answerId: 'answer-1',
      }),
    }),
  )
})

it('поздняя ошибка отменённого запроса не останавливает новый ответ', async () => {
  const callbacks: Parameters<typeof sendMessageStream>[2][] = []
  vi.mocked(sendMessageStream).mockImplementation(
    async (_text, _session, callback) => {
      callbacks.push(callback)
    },
  )
  const { result } = renderHook(useChatContext, { wrapper })
  await act(async () => {
    await result.current.submitMessage('Первый')
  })
  act(() => result.current.stopStreaming())
  await act(async () => {
    await result.current.submitMessage('Второй')
  })
  act(() => callbacks[0].onError(new DOMException('Отменено', 'AbortError')))
  expect(result.current.isLoading).toBe(true)
  act(() => {
    callbacks[1].onChunk('Новый ответ')
    callbacks[1].onDone()
  })
  expect(result.current.messages.at(-1)?.text).toBe('Новый ответ')
  expect(result.current.isLoading).toBe(false)
})

it.each([true, false])(
  'передаёт режим виджета транспорту, stream=%s',
  async (stream) => {
    vi.mocked(sendMessageStream).mockImplementation(
      async (_text, _session, callbacks) => {
        callbacks.onChunk('Ответ')
        callbacks.onDone()
      },
    )
    const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
      <ChatProvider stream={stream}>{children}</ChatProvider>
    )

    const { result } = renderHook(useChatContext, { wrapper })
    await act(async () => {
      await result.current.submitMessage('Вопрос')
    })
    expect(vi.mocked(sendMessageStream).mock.calls[0][3]).toBe(
      createAccessToken,
    )
    expect(vi.mocked(sendMessageStream).mock.calls[0][5]).toBe(stream)
    expect(result.current.messages[1].text).toBe('Ответ')
    expect(result.current.isLoading).toBe(false)
  },
)

it('десктоп: смена урла не закрывает плавающий виджет', () => {
  const { result, rerender } = renderHook(useChatContext, { wrapper })
  act(() => result.current.setIsOpen(true))
  location.pathname = '/other'
  rerender()
  expect(result.current.isOpen).toBe(true)
  expect(result.current.isExpanded).toBe(false)
})

it('десктоп: смена урла сворачивает развёрнутый виджет, но не закрывает', () => {
  const { result, rerender } = renderHook(useChatContext, { wrapper })
  act(() => {
    result.current.setIsOpen(true)
    result.current.setIsExpanded(true)
  })
  location.pathname = '/other'
  rerender()
  expect(result.current.isOpen).toBe(true)
  expect(result.current.isExpanded).toBe(false)
})

it('мобилка: смена урла закрывает виджет', () => {
  viewport.floating = false
  const { result, rerender } = renderHook(useChatContext, { wrapper })
  act(() => result.current.setIsOpen(true))
  location.pathname = '/other'
  rerender()
  expect(result.current.isOpen).toBe(false)
  expect(result.current.isExpanded).toBe(false)
})
