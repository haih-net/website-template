import type { ChatErrorDetails } from '../lib/errors'

export const CHAT_SESSION_STORAGE_KEY = 'chat_session_id'

// Начиная с этой ширины виджет плавает в окне, ниже — занимает весь экран.
export const CHAT_FLOATING_BREAKPOINT = 480
export const CHAT_FLOATING_MEDIA_QUERY = `(min-width: ${CHAT_FLOATING_BREAKPOINT}px)`

export type ChatMessage = {
  id: string
  text: string
  isUser: boolean
  error?: ChatErrorDetails
}
