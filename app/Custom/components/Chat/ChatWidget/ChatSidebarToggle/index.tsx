import React, { useCallback } from 'react'
import { useAppContext } from 'app/Custom/components/AppContext'
import { SidebarToggleButton } from '../styles'

export type ChatSidebarToggleProps = {
  placement?: 'header' | 'sidebar'
}

// Кнопка одна на оба состояния: в виджете открывает сайдбар, в сайдбаре — закрывает его.
export const ChatSidebarToggle: React.FC<ChatSidebarToggleProps> = ({
  placement = 'header',
}) => {
  const appContext = useAppContext()
  const setChatDisplayVariant = appContext?.setChatDisplayVariant
  const isSidebarOpen = appContext?.chatDisplayVariant === 'sidebar'

  const handleClick = useCallback((): void => {
    setChatDisplayVariant?.(isSidebarOpen ? null : 'sidebar')
  }, [isSidebarOpen, setChatDisplayVariant])

  if (!setChatDisplayVariant) {
    return null
  }

  const label = isSidebarOpen
    ? 'Закрыть чат в боковой панели'
    : 'Открыть чат в боковой панели'

  return (
    <SidebarToggleButton
      type="button"
      data-placement={placement}
      data-active={isSidebarOpen}
      aria-label={label}
      aria-pressed={isSidebarOpen}
      title={label}
      onClick={handleClick}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="4" width="18" height="16" rx="2" />
        {isSidebarOpen ? (
          <path
            d="M15 4h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-2z"
            fill="currentColor"
            stroke="none"
          />
        ) : (
          <path d="M15 4v16" />
        )}
      </svg>
    </SidebarToggleButton>
  )
}
