import type { PointerEvent as ReactPointerEvent } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

export const CHAT_SIDEBAR_DEFAULT_WIDTH = 420
export const CHAT_SIDEBAR_MIN_WIDTH = 320
// Больше этой доли окна сайдбар не забирает: контент слева должен оставаться читаемым.
const CHAT_SIDEBAR_MAX_WIDTH_RATIO = 0.6

type ResizerHandlers = {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void
  onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void
}

export type ChatSidebarWidth = {
  width: number
  isResizing: boolean
  resizerProps: ResizerHandlers
}

type Gesture = {
  pointerId: number
  startX: number
  startWidth: number
  handle: HTMLElement
}

const clampWidth = (width: number): number => {
  const maxWidth = Math.max(
    CHAT_SIDEBAR_MIN_WIDTH,
    window.innerWidth * CHAT_SIDEBAR_MAX_WIDTH_RATIO,
  )

  return Math.max(CHAT_SIDEBAR_MIN_WIDTH, Math.min(width, maxWidth))
}

// Ширина сайдбара живёт здесь, бордер между колонками её только меняет.
export const useChatSidebarWidth = ({
  enabled,
}: {
  enabled: boolean
}): ChatSidebarWidth => {
  const [width, setWidth] = useState(CHAT_SIDEBAR_DEFAULT_WIDTH)
  const [isResizing, setIsResizing] = useState(false)
  const gestureRef = useRef<Gesture | null>(null)

  useEffect(() => {
    if (!enabled) {
      return
    }

    const handleResize = (): void => {
      setWidth((current) => clampWidth(current))
    }

    handleResize()
    window.addEventListener('resize', handleResize)

    return () => window.removeEventListener('resize', handleResize)
  }, [enabled])

  const endGesture = useCallback((pointerId: number): void => {
    const gesture = gestureRef.current

    if (!gesture || gesture.pointerId !== pointerId) {
      return
    }

    gestureRef.current = null
    setIsResizing(false)

    if (gesture.handle.hasPointerCapture(pointerId)) {
      gesture.handle.releasePointerCapture(pointerId)
    }
  }, [])

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      if (event.button !== 0) {
        return
      }

      const handle = event.currentTarget
      handle.setPointerCapture(event.pointerId)
      gestureRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startWidth: width,
        handle,
      }
      setIsResizing(true)
      event.preventDefault()
    },
    [width],
  )

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      const gesture = gestureRef.current

      if (!gesture || gesture.pointerId !== event.pointerId) {
        return
      }

      // Сдвиг влево расширяет сайдбар, вправо — сужает.
      setWidth(clampWidth(gesture.startWidth + gesture.startX - event.clientX))
    },
    [],
  )

  const onPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLElement>): void => {
      endGesture(event.pointerId)
    },
    [endGesture],
  )

  const onPointerCancel = onPointerUp

  return {
    width,
    isResizing,
    resizerProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
    },
  }
}
