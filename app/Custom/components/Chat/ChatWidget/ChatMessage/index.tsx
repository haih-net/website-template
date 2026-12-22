import React from 'react'
import { Markdown } from 'app/Custom/components/Markdown'
import type { ChatErrorDetails, ChatErrorSide } from '../../lib/errors'
import {
  ErrorBody,
  ErrorMeta,
  ErrorMetaRow,
  ErrorText,
  ErrorTitle,
  MessageStyled,
} from './styles'

interface ChatMessageProps {
  id: string
  isUser: boolean
  text?: string
  error?: ChatErrorDetails
}

const sideLabels: Record<ChatErrorSide, string> = {
  client: 'клиент (браузер)',
  server: 'сервер',
  transport: 'соединение',
}

interface ErrorRow {
  label: string
  value: string
}

const errorRows = (error: ChatErrorDetails): ErrorRow[] => {
  const rows: ErrorRow[] = [{ label: 'Сторона', value: sideLabels[error.side] }]
  if (error.stage) {
    rows.push({ label: 'Этап', value: error.stage })
  }
  if (error.code) {
    rows.push({ label: 'Код', value: error.code })
  }
  if (error.status) {
    rows.push({ label: 'HTTP', value: String(error.status) })
  }
  if (error.answerId) {
    rows.push({ label: 'Ответ', value: error.answerId })
  }
  return rows
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  id,
  isUser,
  text,
  error,
}) => {
  return (
    <MessageStyled
      key={id}
      data-message-id={id}
      data-user={isUser}
      data-error={error ? 'true' : 'false'}
    >
      {error ? (
        <ErrorBody role="alert">
          <ErrorTitle>Не удалось получить ответ</ErrorTitle>
          <ErrorText>{error.message}</ErrorText>
          {error.detail && error.detail !== error.message ? (
            <ErrorText>{error.detail}</ErrorText>
          ) : null}
          <ErrorMeta>
            {errorRows(error).map(({ label, value }) => (
              <ErrorMetaRow key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </ErrorMetaRow>
            ))}
          </ErrorMeta>
        </ErrorBody>
      ) : text ? (
        <Markdown>{text}</Markdown>
      ) : null}
    </MessageStyled>
  )
}

export const ChatMessageMemo = React.memo(ChatMessage)
