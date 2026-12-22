import { readCodexEvent, type CodexStreamEvent } from './codexEvents'
import { ChatRequestError, chatErrorMessage } from './errors'

const readField = (value: unknown, key: string): string | undefined => {
  if (!value || typeof value !== 'object' || !(key in value)) {
    return
  }
  const field = (value as Record<string, unknown>)[key]
  if (typeof field === 'string' && field.trim()) {
    return field
  }
  if (typeof field === 'number' && Number.isFinite(field)) {
    return String(field)
  }
  return undefined
}

export async function* readCompletionStream(
  body: ReadableStream<Uint8Array>,
  onMetadata?: (metadata: { id?: string; created?: number }) => void,
  onToolCalls?: (delta: unknown) => void,
  onUsage?: (usage: unknown) => void,
  onCodexEvent?: (event: CodexStreamEvent) => void,
): AsyncGenerator<string> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let data: string[] = []
  let completed = false
  const event = (): string | undefined => {
    const payload = data.join('\n')
    data = []
    if (!payload) {
      return
    }
    if (payload === '[DONE]') {
      completed = true
      return
    }
    let value: unknown
    try {
      value = JSON.parse(payload)
    } catch (error) {
      throw new ChatRequestError(
        {
          message: 'Сервер прислал некорректный потоковый ответ',
          side: 'server',
          detail: payload.slice(0, 200),
        },
        { cause: error },
      )
    }
    if (!value || typeof value !== 'object') {
      throw new ChatRequestError({
        message: 'Некорректный ответ модели',
        side: 'server',
        detail: payload.slice(0, 200),
      })
    }
    if ('codexEvent' in value) {
      onCodexEvent?.(readCodexEvent(value.codexEvent))
    }
    if ('usage' in value && value.usage) {
      onUsage?.(value.usage)
    }
    onMetadata?.({
      id: 'id' in value && typeof value.id === 'string' ? value.id : undefined,
      created:
        'created' in value && typeof value.created === 'number'
          ? value.created
          : undefined,
    })
    if ('error' in value && value.error) {
      throw new ChatRequestError(
        {
          message: chatErrorMessage(value.error, 'Ошибка при генерации ответа'),
          side: 'server',
          code: readField(value, 'code') ?? readField(value.error, 'code'),
          stage: readField(value, 'stage'),
          answerId: readField(value, 'id'),
        },
        { cause: value.error },
      )
    }
    if (!('choices' in value) || !Array.isArray(value.choices)) {
      return
    }
    const choice: unknown = value.choices[0]
    if (!choice || typeof choice !== 'object') {
      return
    }
    if ('finish_reason' in choice && choice.finish_reason === 'error') {
      throw new ChatRequestError(
        {
          message: 'Ответ модели прерван',
          side: 'server',
          stage: readField(value, 'stage'),
          answerId: readField(value, 'id'),
        },
        { cause: value },
      )
    }
    if (
      !('delta' in choice) ||
      !choice.delta ||
      typeof choice.delta !== 'object'
    ) {
      return
    }
    if ('tool_calls' in choice.delta) {
      onToolCalls?.(choice.delta.tool_calls)
    }
    const content: unknown =
      'content' in choice.delta ? choice.delta.content : undefined

    return typeof content === 'string' ? content : undefined
  }

  try {
    while (!completed) {
      let chunk: ReadableStreamReadResult<Uint8Array>
      try {
        chunk = await reader.read()
      } catch (error) {
        // Отмена запроса пользователем — не ошибка соединения.
        if (error instanceof Error && error.name === 'AbortError') {
          throw error
        }
        throw new ChatRequestError(
          {
            message: 'Соединение прервано до завершения ответа',
            side: 'transport',
            detail: error instanceof Error ? error.message : String(error),
          },
          { cause: error },
        )
      }
      const { done, value } = chunk
      buffer += done
        ? decoder.decode()
        : decoder.decode(value, { stream: true })
      if (buffer.length > 1_000_000) {
        throw new ChatRequestError({
          message: 'Слишком большой фрагмент ответа',
          side: 'client',
        })
      }
      let newline: number
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline).replace(/\r$/, '')
        buffer = buffer.slice(newline + 1)
        if (line === '') {
          const text = event()
          if (text) {
            yield text
          }
          if (completed) {
            break
          }
        } else if (line.startsWith('data:')) {
          data.push(line.slice(5).replace(/^ /, ''))
        }
      }
      if (done) {
        if (buffer.startsWith('data:')) {
          data.push(buffer.slice(5).replace(/^ /, '').replace(/\r$/, ''))
        }
        const text = event()
        if (text) {
          yield text
        }
        if (!completed) {
          throw new ChatRequestError({
            message: 'Соединение прервано до завершения ответа',
            side: 'transport',
          })
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}
