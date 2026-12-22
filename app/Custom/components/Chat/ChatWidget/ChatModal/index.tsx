import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMediaQuery } from 'app/Custom/hooks/useMediaQuery'
import {
  clampRectToViewport,
  useRectTransform,
} from 'app/Custom/hooks/useRectTransform'
import type { Rect, ResizeCorner } from 'app/Custom/hooks/useRectTransform'
import {
  ChatWindow,
  ChatHeader,
  ChatTitle,
  HeaderButtons,
  ExpandButton,
  CloseButton,
  ResizeHandle,
} from '../styles'
import { CHAT_FLOATING_MEDIA_QUERY } from '../interfaces'
import { ChatSidebarToggle } from '../ChatSidebarToggle'
// import { useStopPropagationScroll } from 'src/hooks/useStopPropagationScroll'

const MIN_WIDTH = 300
const MIN_HEIGHT = 320
const CORNERS: ResizeCorner[] = ['nw', 'ne', 'sw', 'se']

export type ChatModalProps = {
  anchorRef?: React.RefObject<HTMLButtonElement | null>
  children: React.ReactNode
  isExpanded: boolean
  /** Размер и положение виджета. Хранятся у родителя, чтобы переживать закрытие. */
  rect: Rect | null
  onRectChange: (rect: Rect) => void
  onClose: () => void
  onExpand: () => void
}

export const ChatModal: React.FC<ChatModalProps> = ({
  children,
  anchorRef,
  isExpanded,
  rect,
  onRectChange,
  onClose,
  onExpand,
}) => {
  const isFloating = useMediaQuery(CHAT_FLOATING_MEDIA_QUERY)
  const [windowElement, setWindowElement] = useState<HTMLDivElement | null>(
    null,
  )

  const transform = useRectTransform({
    enabled: isFloating && !isExpanded,
    element: windowElement,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    onChange: onRectChange,
  })

  useLayoutEffect(() => {
    if (
      !isFloating ||
      isExpanded ||
      !windowElement ||
      !anchorRef?.current ||
      rect
    ) {
      return
    }
    const anchor = anchorRef.current.getBoundingClientRect()
    const width = windowElement.offsetWidth
    const height = windowElement.offsetHeight
    const gap = 12
    const above = anchor.top - height - gap
    const below = anchor.bottom + gap
    const top = above >= 0 ? above : below
    onRectChange(
      clampRectToViewport(
        {
          left: anchor.right - width,
          top,
          width,
          height,
        },
        MIN_WIDTH,
        MIN_HEIGHT,
      ),
    )
  }, [anchorRef, isExpanded, isFloating, onRectChange, rect, windowElement])

  // Окно браузера может уменьшиться — не даём виджету уехать за видимую область.
  useEffect(() => {
    const handleResize = (): void => {
      if (!rect) {
        return
      }

      const next = clampRectToViewport(rect, MIN_WIDTH, MIN_HEIGHT)

      if (
        next.left !== rect.left ||
        next.top !== rect.top ||
        next.width !== rect.width ||
        next.height !== rect.height
      ) {
        onRectChange(next)
      }
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [onRectChange, rect])

  const windowStyle: React.CSSProperties | undefined =
    isFloating && !isExpanded
      ? {
          ...(rect
            ? {
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
                right: 'auto',
                bottom: 'auto',
                maxWidth: 'none',
                maxHeight: 'none',
              }
            : {}),
        }
      : undefined

  const setWindowRef = useCallback((element: HTMLDivElement | null): void => {
    setWindowElement(element)
  }, [])

  const stopPropagation = useCallback((e: React.SyntheticEvent) => {
    e.stopPropagation()
  }, [])

  // const { containerRef } = useStopPropagationScroll()

  const modalContent = (
    <ChatWindow
      ref={setWindowRef}
      style={windowStyle}
      data-testid="chat-window"
      data-expanded={isExpanded}
      data-resizing={transform.isResizing}
      data-resize-corner={transform.corner ?? undefined}
      onClick={stopPropagation}
      onMouseDown={stopPropagation}
      onTouchStart={stopPropagation}
      onTouchMove={stopPropagation}
      // ref={containerRef}
    >
      <ChatHeader
        {...transform.dragHandleProps}
        data-testid="chat-header"
        data-draggable={isFloating && !isExpanded}
        data-dragging={transform.isDragging}
      >
        <ChatTitle>ИИ-помощник</ChatTitle>
        <HeaderButtons>
          <ChatSidebarToggle />
          <ExpandButton aria-label="Изменить размер чата" onClick={onExpand}>
            {isExpanded ? (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
              </svg>
            )}
          </ExpandButton>
          <CloseButton aria-label="Закрыть чат" onClick={onClose}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </CloseButton>
        </HeaderButtons>
      </ChatHeader>

      {children}

      {isFloating &&
        !isExpanded &&
        CORNERS.map((corner) => (
          <ResizeHandle
            key={corner}
            data-corner={corner}
            data-testid={`chat-resize-${corner}`}
            aria-hidden="true"
            {...transform.getHandleProps(corner)}
          />
        ))}
    </ChatWindow>
  )

  return createPortal(modalContent, document.body)
}
