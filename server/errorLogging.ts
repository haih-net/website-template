export interface ErrorReporter {
  error: (...details: unknown[]) => void
}

export const errorReporter: ErrorReporter = {
  error: (...details): void => console.error(...details),
}

// Серверные сбои обязаны попадать в консоль сервера в любом окружении:
// по этой записи ищут причину, в том числе по идентификатору ответа.
export function logServerError(
  event: string,
  error: unknown,
  context: Record<string, unknown> = {},
): void {
  errorReporter.error(
    `[${event}]`,
    { time: new Date().toISOString(), ...context },
    error,
  )
}

export function logDevError(
  event: string,
  error: unknown,
  context: Record<string, unknown> = {},
): void {
  if (process.env.NODE_ENV === 'development') {
    logServerError(event, error, context)
  }
}
