import type { CreateAccessTokenMutationFn } from 'app/gql/generated'
import {
  withAccessToken,
  InvalidAccessTokenError,
} from '../../AccessToken/helpers/withAccessToken'
import type { CodexStreamEvent } from './codexEvents'
import {
  ChatRequestError,
  chatErrorMessage,
  chatErrorSideForStatus,
  readChatErrorPayload,
} from './errors'
import { readCompletionStream } from './completionStream'

export type StreamCallbacks = {
  onEvent?: (event: CodexStreamEvent) => void
  onChunk: (text: string) => void
  onDone: () => void
  onError: (error: Error) => void
}

const isAbort = (error: unknown): boolean =>
  error instanceof Error && error.name === 'AbortError'

// Сетевая ошибка браузера (обрыв, DNS, CORS) приходит как TypeError,
// иногда внутри причины вышестоящей ошибки.
const networkFailure = (error: unknown): string | undefined => {
  let current: unknown = error
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (current instanceof Error && current.name === 'TypeError') {
      return current.message
    }
    current = current instanceof Error ? current.cause : undefined
  }
  return undefined
}

const describeFailure = (error: unknown): ChatRequestError => {
  if (error instanceof ChatRequestError) {
    return error
  }
  if (error instanceof InvalidAccessTokenError) {
    return new ChatRequestError(
      {
        message: error.message,
        side: 'client',
        code: 'INVALID_ACCESS_TOKEN',
      },
      { cause: error },
    )
  }
  const network = networkFailure(error)
  if (network) {
    return new ChatRequestError(
      {
        message: 'Не удалось соединиться с сервером',
        side: 'transport',
        detail: network,
      },
      { cause: error },
    )
  }
  const message = error instanceof Error ? error.message : String(error)
  return new ChatRequestError(
    {
      message: message.trim() || 'Не удалось получить ответ',
      side: 'server',
      detail:
        error instanceof Error && error.name !== 'Error'
          ? error.name
          : undefined,
    },
    { cause: error },
  )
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
            const payload = await readChatErrorPayload(response)
            throw new InvalidAccessTokenError(payload.message)
          }
        }
        return response
      },
      abortSignal,
    )

    if (!response.ok) {
      const payload = await readChatErrorPayload(response)
      throw new ChatRequestError({
        message: payload.message,
        side: chatErrorSideForStatus(response.status),
        status: response.status,
        code: payload.code,
        stage: payload.stage,
        answerId: payload.answerId,
      })
    }
    if (!stream) {
      if (!response.headers.get('content-type')?.includes('application/json')) {
        throw new ChatRequestError({
          message: 'Сервер не вернул JSON-ответ',
          side: 'server',
          status: response.status,
          detail: response.headers.get('content-type') ?? undefined,
        })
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
        throw new ChatRequestError(
          {
            message: chatErrorMessage(result, 'Некорректный ответ сервера'),
            side: 'server',
            status: response.status,
          },
          { cause: result },
        )
      }
      callbacks.onChunk(result.content)
      callbacks.onDone()
      return
    }
    if (
      !response.body ||
      !response.headers.get('content-type')?.includes('text/event-stream')
    ) {
      throw new ChatRequestError({
        message: 'Сервер не вернул потоковый ответ',
        side: 'server',
        status: response.status,
        detail: response.headers.get('content-type') ?? undefined,
      })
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
    if (isAbort(error)) {
      callbacks.onError(error as Error)
      return
    }
    callbacks.onError(describeFailure(error))
  }
}

export const isCodexChat: boolean =
  import.meta.env.VITE_CHAT_AGENT === 'codex' ||
  import.meta.env.VITE_CHAT_AGENT === 'codex-run'
