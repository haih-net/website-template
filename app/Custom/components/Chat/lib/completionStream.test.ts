import { expect, it } from 'vitest'
import { readCompletionStream } from './completionStream'

const collect = async (source: string, chunkSize = 1): Promise<string> => {
  const bytes = new TextEncoder().encode(source)
  let offset = 0
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.length) {
        controller.close()
        return
      }
      controller.enqueue(bytes.slice(offset, (offset += chunkSize)))
    },
  })

  let result = ''
  for await (const text of readCompletionStream(stream)) {
    result += text
  }
  return result
}

it('собирает UTF-8 и SSE, разделённые по одному байту, игнорирует heartbeat', async () => {
  expect(
    await collect(
      ': heartbeat\r\n\r\ndata: {"choices":[{"delta":{"content":"Привет 🧖"}}]}\r\n\r\ndata: [DONE]\r\n\r\n',
    ),
  ).toBe('Привет 🧖')
})
it.each([
  'data: {"choices":[{"delta":{"content":"Часть"}}]}\n\n',
  'data: {"error":{"message":"failure"}}\n\n',
  'data: {broken}\n\n',
])('не считает оборванный или ошибочный поток успешным', async (source) => {
  await expect(collect(source)).rejects.toThrow()
})
it('принимает завершающий маркер без последнего перевода строки', async () => {
  expect(await collect('data: [DONE]', 20)).toBe('')
})

it('сохраняет исходную ошибку провайдера для серверной диагностики', async () => {
  const cause = { message: 'Provider rejected the model', code: 400 }
  await expect(
    collect(`data: ${JSON.stringify({ error: cause })}\n\n`),
  ).rejects.toMatchObject({
    message: cause.message,
    cause,
  })
})

it('переносит этап, код и идентификатор ответа из ошибки сервера', async () => {
  const payload = {
    success: false,
    error: 'Помощник занят',
    stage: 'provider_request',
    code: 'BUSY',
    id: 'answer-1',
  }

  await expect(
    collect(`data: ${JSON.stringify(payload)}\n\n`),
  ).rejects.toMatchObject({
    message: 'Помощник занят',
    details: {
      side: 'server',
      stage: 'provider_request',
      code: 'BUSY',
      answerId: 'answer-1',
    },
  })
})

it('обрыв потока относит к сбою соединения', async () => {
  await expect(
    collect('data: {"choices":[{"delta":{"content":"Часть"}}]}\n\n'),
  ).rejects.toMatchObject({
    message: 'Соединение прервано до завершения ответа',
    details: { side: 'transport' },
  })
})

it('сбой чтения потока относит к сбою соединения', async () => {
  const stream = new ReadableStream<Uint8Array>({
    pull() {
      throw new Error('socket hang up')
    },
  })

  await expect(readCompletionStream(stream).next()).rejects.toMatchObject({
    message: 'Соединение прервано до завершения ответа',
    details: { side: 'transport', detail: 'socket hang up' },
  })
})

it('отмена чтения остаётся отменой, а не ошибкой соединения', async () => {
  const stream = new ReadableStream<Uint8Array>({
    pull() {
      throw new DOMException('Отменено', 'AbortError')
    },
  })

  await expect(readCompletionStream(stream).next()).rejects.toMatchObject({
    name: 'AbortError',
  })
})
