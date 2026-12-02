import type { CreateAccessTokenMutationFn } from 'app/gql/generated'
import {
  withAccessToken,
  InvalidAccessTokenError,
} from '../../AccessToken/helpers/withAccessToken'
import type { CodexStreamEvent } from './codexEvents'
import { chatErrorMessage, readChatError } from './errors'
import { readCompletionStream } from './completionStream'

export type StreamCallbacks = {
  onEvent?: (event: CodexStreamEvent) => void
  onChunk: (text: string) => void
  onDone: () => void
  onError: (error: Error) => void
}

// Старый транспорт n8n использовал следующее правило:
// incomplete JSON, skip
// SSE собирается до границы события; ошибки JSON теперь завершают запрос.
export async function sendMessageStream(
  message: string,
  _sessionId: string,
  callbacks: StreamCallbacks,
  createAccessToken: CreateAccessTokenMutationFn,
  abortSignal?: AbortSignal,
  stream = true,
): Promise<void> {
  try {
    const pageUrl = window.location.href
    const response = await withAccessToken(
      createAccessToken,
      async (token) => {
        const userToken = localStorage.getItem('token')
        const response = await fetch(isCodexChat ? '/api/codex' : '/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: stream ? 'text/event-stream' : 'application/json',
            'access-token': token,
            ...(userToken ? { Authorization: `Bearer ${userToken}` } : {}),
            'X-Chat-Page-Url': pageUrl,
          },
          body: JSON.stringify({ message, stream }),
          signal: abortSignal,
        })

        if (response.status === 401) {
          const error: unknown = await response
            .clone()
            .json()
            .catch(() => null)

          if (
            error &&
            typeof error === 'object' &&
            'code' in error &&
            error.code === 'INVALID_ACCESS_TOKEN'
          ) {
            const message = await readChatError(response)
            throw new InvalidAccessTokenError(message)
          }
        }
        return response
      },
      abortSignal,
    )

    if (!response.ok) {
      throw new Error(await readChatError(response))
    }
    if (!stream) {
      if (!response.headers.get('content-type')?.includes('application/json')) {
        throw new Error('Сервер не вернул JSON-ответ')
      }
      const result: unknown = await response.json()
      if (
        !result ||
        typeof result !== 'object' ||
        !('success' in result) ||
        result.success !== true ||
        !('content' in result) ||
        typeof result.content !== 'string'
      ) {
        throw new Error(chatErrorMessage(result, 'Некорректный ответ сервера'))
      }
      callbacks.onChunk(result.content)
      callbacks.onDone()
      return
    }
    if (
      !response.body ||
      !response.headers.get('content-type')?.includes('text/event-stream')
    ) {
      throw new Error('Сервер не вернул потоковый ответ')
    }
    for await (const text of readCompletionStream(
      response.body,
      undefined,
      undefined,
      undefined,
      callbacks.onEvent,
    )) {
      callbacks.onChunk(text)
    }
    callbacks.onDone()
  } catch (error) {
    callbacks.onError(error instanceof Error ? error : new Error(String(error)))
  }
}

export const isCodexChat: boolean = import.meta.env.VITE_CHAT_AGENT === 'codex'
