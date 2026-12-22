export class AgentError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly answerId?: string,
    options?: ErrorOptions,
    readonly code?: 'INVALID_ACCESS_TOKEN',
    // Этап серверной обработки, на котором случился сбой:
    // по нему видно, ошибка в обращении к модели, в инструментах или в хранилище.
    readonly stage?: string,
  ) {
    super(message, options)
    this.name = 'AgentError'
  }
}
