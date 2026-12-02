import { CombinedGraphQLErrors } from '@apollo/client'
// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  ACCESS_TOKEN,
  InvalidAccessTokenError,
  withAccessToken,
} from './withAccessToken'

const mutate = vi.fn()
beforeEach(() => {
  localStorage.clear()
  mutate.mockReset()
})
afterEach(() => vi.restoreAllMocks())

it.each([null, '', '   '])(
  'получает отсутствующий или пустой токен: %s',
  async (value) => {
    if (value !== null) {
      localStorage.setItem(ACCESS_TOKEN, value)
    }
    mutate.mockResolvedValue({ data: { createAccessToken: 'access' } })
    const operation = vi.fn(async (token: string) => token)
    expect(await withAccessToken(mutate, operation)).toBe('access')
    expect(mutate).toHaveBeenCalledOnce()
  },
)

it.each([
  new Error('Сеть недоступна'),
  { data: null },
  { data: { createAccessToken: '' } },
  { data: { createAccessToken: '   ' } },
  { data: { createAccessToken: 42 } },
])(
  'не выполняет действие и выдаёт ошибку только после трёх неудачных получений: %s',
  async (failure) => {
    mutate.mockImplementation(async () => {
      if (failure instanceof Error) {
        throw failure
      }
      return failure
    })
    const operation = vi.fn()
    await expect(withAccessToken(mutate, operation)).rejects.toThrow()
    expect(mutate).toHaveBeenCalledTimes(3)
    expect(operation).not.toHaveBeenCalled()
    expect(localStorage.getItem(ACCESS_TOKEN)).toBeNull()
  },
)

it('восстанавливается на третьей попытке после неверного токена и сбоя выдачи', async () => {
  localStorage.setItem(ACCESS_TOKEN, ' invalid ')
  localStorage.setItem('token', 'user-jwt')
  mutate
    .mockRejectedValueOnce(new Error('Сеть'))
    .mockResolvedValueOnce({ data: { createAccessToken: 'new' } })
  const operation = vi.fn(async (token: string) => {
    if (token !== 'new') {
      throw new InvalidAccessTokenError('Отказ')
    }
    return 'accepted'
  })

  expect(await withAccessToken(mutate, operation)).toBe('accepted')
  expect(mutate).toHaveBeenCalledTimes(2)
  expect(mutate).toHaveBeenLastCalledWith(
    expect.objectContaining({
      variables: {
        data: { legacyChatToken: ' invalid ', legacyCodexToken: null },
      },
    }),
  )
  expect(operation).toHaveBeenCalledTimes(2)
  expect(localStorage.getItem('token')).toBe('user-jwt')
})

it('объединяет параллельное получение, отмена одного действия не отменяет другое', async () => {
  let finish: (value: { data: { createAccessToken: string } }) => void = () =>
    undefined

  mutate.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve
    }),
  )
  const controller = new AbortController()
  const first = vi.fn()
  const second = vi.fn(async (token: string) => token)
  const cancelled = withAccessToken(mutate, first, controller.signal)
  const continued = withAccessToken(mutate, second)
  controller.abort(new Error('Отменено'))
  await expect(cancelled).rejects.toThrow('Отменено')
  finish({ data: { createAccessToken: 'shared' } })
  await expect(continued).resolves.toBe('shared')
  expect(mutate).toHaveBeenCalledOnce()
  expect(first).not.toHaveBeenCalled()
  expect(second).toHaveBeenCalledOnce()
})

it('не удаляет обновлённый токен при запоздалом отказе старому', async () => {
  localStorage.setItem(ACCESS_TOKEN, 'old')
  const operation = vi.fn(async (token: string) => {
    if (token === 'old') {
      localStorage.setItem(ACCESS_TOKEN, 'renewed')
      throw new InvalidAccessTokenError('Отказ')
    }
    return token
  })

  await expect(withAccessToken(mutate, operation)).resolves.toBe('renewed')
  expect(mutate).not.toHaveBeenCalled()
})

it('не повторяет действие при ошибке после получения доступа', async () => {
  localStorage.setItem(ACCESS_TOKEN, 'valid')
  const operation = vi
    .fn()
    .mockRejectedValue(new Error('Ответ потерян после записи'))

  await expect(withAccessToken(mutate, operation)).rejects.toThrow(
    'Ответ потерян',
  )
  expect(operation).toHaveBeenCalledOnce()
  expect(mutate).not.toHaveBeenCalled()
})

it('обновляет доступ при GraphQL INVALID_ACCESS_TOKEN и выполняет действие один раз после восстановления', async () => {
  localStorage.setItem(ACCESS_TOKEN, 'old')
  mutate.mockResolvedValue({ data: { createAccessToken: 'new' } })
  const operation = vi
    .fn()
    .mockRejectedValueOnce(
      new CombinedGraphQLErrors({
        errors: [
          { message: 'Отказ', extensions: { code: 'INVALID_ACCESS_TOKEN' } },
        ],
      }),
    )
    .mockResolvedValueOnce('accepted')

  await expect(withAccessToken(mutate, operation)).resolves.toBe('accepted')
  expect(operation).toHaveBeenCalledTimes(2)
  expect(mutate).toHaveBeenCalledOnce()
})
