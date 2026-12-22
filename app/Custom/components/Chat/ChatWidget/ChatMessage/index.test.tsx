// @vitest-environment jsdom
import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { ChatMessage } from '.'

afterEach(cleanup)

it('показывает сторону, этап, код и идентификатор ответа', () => {
  render(
    <ChatMessage
      id="error-1"
      isUser={false}
      text="Insufficient credits"
      error={{
        message: 'Insufficient credits',
        side: 'server',
        stage: 'provider_request',
        code: '402',
        status: 502,
        answerId: 'answer-1',
      }}
    />,
  )
  const alert = screen.getByRole('alert')
  expect(alert.textContent).toContain('Не удалось получить ответ')
  expect(alert.textContent).toContain('Insufficient credits')
  expect(alert.textContent).toContain('сервер')
  expect(alert.textContent).toContain('provider_request')
  expect(alert.textContent).toContain('402')
  expect(alert.textContent).toContain('502')
  expect(alert.textContent).toContain('answer-1')
})

it('без ошибки выводит текст сообщения', () => {
  render(<ChatMessage id="answer-1" isUser={false} text="Ответ модели" />)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByText('Ответ модели')).toBeTruthy()
})
