import { once } from 'node:events'
import type { Response } from 'express'
import { chatErrorMessage } from '../../../app/Custom/components/Chat/lib/errors'
import { logServerError } from '../../errorLogging'
import { AgentError } from '../agent/errors'
import type { AgentEvent, AgentResult } from '../agent/types'

// Обрыв соединения клиентом — действие пользователя, а не сбой сервера.
export const CLIENT_DISCONNECT = 'Клиент закрыл соединение'

export interface ChatFailureContext {
  chatDialogueId?: string | null
  messageId?: string
  endpoint?: string
  details?: Record<string, unknown>
}

export interface ChatResponse {
  event: (event: AgentEvent, signal: AbortSignal) => Promise<void>
  finish: (result: AgentResult) => Promise<void>
  fail: (error: unknown, context?: ChatFailureContext) => void
}

export function createChatResponse(
  res: Response,
  stream: boolean,
  signal: AbortSignal,
): ChatResponse {
  const write = async (
    data: string,
    writeSignal: AbortSignal = signal,
  ): Promise<void> => {
    writeSignal.throwIfAborted()
    if (!res.write(`data: ${data}\n\n`)) {
      await once(res, 'drain', { signal: writeSignal })
    }
  }

  return {
    event: async (event, runSignal) => {
      if (!stream) {
        return
      }
      if (event.type === 'ready' && !res.headersSent) {
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
        res.setHeader('X-Accel-Buffering', 'no')
        res.flushHeaders()
      } else if (event.type === 'content') {
        await write(
          JSON.stringify({ choices: [{ delta: { content: event.content } }] }),
          runSignal,
        )
      }
    },
    finish: async (result) => {
      if (!stream) {
        res.json(result)
        return
      }
      await write(
        JSON.stringify({
          id: result.id,
          usage: {
            prompt_tokens: result.usage.inputTokens,
            prompt_tokens_details: { cached_tokens: result.usage.cachedTokens },
            completion_tokens: result.usage.outputTokens,
          },
          choices: [],
        }),
      )
      await write('[DONE]')
      res.end()
    },
    fail: (error, context = {}) => {
      const status = error instanceof AgentError ? error.status : 502
      const message = chatErrorMessage(error, 'Не удалось связаться с моделью')
      const answerId = error instanceof AgentError ? error.answerId : undefined
      const code = error instanceof AgentError ? error.code : undefined
      const stage = error instanceof AgentError ? error.stage : undefined
      const abortReason =
        signal.reason instanceof Error ? signal.reason.message : undefined

      const clientDisconnected = abortReason === CLIENT_DISCONNECT
      if ((status >= 500 || status === 429) && !clientDisconnected) {
        logServerError('chat.request.failed', error, {
          ...context.details,
          status,
          code,
          stage,
          answerId,
          endpoint: context.endpoint,
          chatDialogueId: context.chatDialogueId,
          messageId: context.messageId,
          headersSent: res.headersSent,
          clientDisconnected: res.destroyed,
          abortReason,
        })
      }
      if (res.destroyed) {
        return
      }
      // Детали ошибки уходят клиенту: по ним видно сторону и этап сбоя.
      const payload = {
        success: false,
        error: message,
        ...(answerId ? { id: answerId } : {}),
        ...(code ? { code } : {}),
        ...(stage ? { stage } : {}),
      }

      if (res.headersSent) {
        res.end(`data: ${JSON.stringify(payload)}\n\n`)
        return
      }
      res.status(status).json(payload)
    },
  }
}
