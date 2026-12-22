export type ChatErrorSide = 'client' | 'server' | 'transport'

export type ChatErrorDetails = {
  message: string
  side: ChatErrorSide
  detail?: string
  code?: string
  stage?: string
  status?: number
  answerId?: string
}

export type ChatErrorPayload = {
  message: string
  code?: string
  stage?: string
  answerId?: string
}

export const chatErrorMessage = (value: unknown, fallback: string): string => {
  if (typeof value === 'string' && value.trim()) {
    return value
  }
  if (value && typeof value === 'object') {
    if ('error' in value) {
      return chatErrorMessage(value.error, fallback)
    }
    if (
      'message' in value &&
      typeof value.message === 'string' &&
      value.message.trim()
    ) {
      return value.message
    }
  }
  return fallback
}

export class ChatRequestError extends Error {
  readonly details: ChatErrorDetails

  constructor(details: ChatErrorDetails, options?: ErrorOptions) {
    super(details.message, options)
    this.name = 'ChatRequestError'
    this.details = details
  }
}

const readText = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value : undefined

// Сторона ошибки по HTTP-статусу: 4xx — отказ по вине запроса,
// 5xx и перегрузка — проблема сервера или модели.
export const chatErrorSideForStatus = (status: number): ChatErrorSide =>
  status >= 500 || status === 429 ? 'server' : 'client'

export const chatErrorDetails = (
  error: unknown,
  fallback = 'Не удалось получить ответ',
): ChatErrorDetails => {
  if (error instanceof ChatRequestError) {
    return error.details
  }
  if (error instanceof Error) {
    return {
      message: readText(error.message) ?? fallback,
      side: 'client',
      detail: error.name === 'Error' ? undefined : readText(error.name),
    }
  }
  return { message: readText(error) ?? fallback, side: 'client' }
}

export const readChatErrorPayload = async (
  response: Response,
  fallback = `Не удалось получить ответ чата (HTTP ${response.status})`,
): Promise<ChatErrorPayload> => {
  const text = await response.text()
  if (!text.trim()) {
    return { message: fallback }
  }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return {
      message: response.headers.get('content-type')?.includes('text/plain')
        ? text
        : fallback,
    }
  }
  const payload: ChatErrorPayload = {
    message: chatErrorMessage(value, fallback),
  }

  if (value && typeof value === 'object') {
    const fields = value as Record<string, unknown>
    const code = readText(fields.code)
    if (code) {
      payload.code = code
    }
    const stage = readText(fields.stage)
    if (stage) {
      payload.stage = stage
    }
    const answerId = readText(fields.id) ?? readText(fields.answerId)
    if (answerId) {
      payload.answerId = answerId
    }
  }
  return payload
}

export const readChatError = async (response: Response): Promise<string> =>
  (await readChatErrorPayload(response)).message
