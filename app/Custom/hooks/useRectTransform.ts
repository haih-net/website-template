import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { HTMLAttributes, PointerEvent } from 'react'

export type Rect = {
  left: number
  top: number
  width: number
  height: number
}

export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se'

type GestureKind = 'drag' | ResizeCorner

type HandleProps = Pick<
  HTMLAttributes<HTMLElement>,
  | 'onPointerDown'
  | 'onPointerMove'
  | 'onPointerUp'
  | 'onPointerCancel'
  | 'onLostPointerCapture'
>

type Gesture = {
  pointerId: number
  kind: GestureKind
  x: number
  y: number
  start: Rect
  handle: HTMLElement
}

export type RectTransformOptions = {
  enabled?: boolean
  element: HTMLElement | null
  onChange: (rect: Rect) => void
  minWidth?: number
  minHeight?: number
}

export type RectTransform = {
  isDragging: boolean
  isResizing: boolean
  corner: ResizeCorner | null
  dragHandleProps: HandleProps
  getHandleProps: (corner: ResizeCorner) => HandleProps
}

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(value, max))

const viewportArea = () => {
  const root = document.documentElement

  return {
    left: 0,
    top: 0,
    right: root.clientWidth,
    bottom: root.clientHeight,
  }
}

// Держит прямоугольник внутри видимой части окна и не даёт ему стать меньше минимума.
export const clampRectToViewport = (
  rect: Rect,
  minWidth: number,
  minHeight: number,
): Rect => {
  const area = viewportArea()
  const width = Math.min(area.right - area.left, Math.max(minWidth, rect.width))
  const height = Math.min(
    area.bottom - area.top,
    Math.max(minHeight, rect.height),
  )

  return {
    left: clamp(rect.left, area.left, area.right - width),
    top: clamp(rect.top, area.top, area.bottom - height),
    width,
    height,
  }
}

// Перемещение за ручку и ресайз за любой угол над одним и тем же прямоугольником:
// координаты считаются от того, что видно на экране в момент старта жеста,
// поэтому состояние можно хранить где угодно снаружи.
export const useRectTransform = ({
  enabled = true,
  element,
  onChange,
  minWidth = 240,
  minHeight = 240,
}: RectTransformOptions): RectTransform => {
  const [kind, setKind] = useState<GestureKind | null>(null)
  const gestureRef = useRef<Gesture | null>(null)

  const endGesture = useCallback((releaseCapture = true): void => {
    const gesture = gestureRef.current
    gestureRef.current = null
    setKind(null)
    if (
      releaseCapture &&
      gesture?.handle.hasPointerCapture(gesture.pointerId)
    ) {
      gesture.handle.releasePointerCapture(gesture.pointerId)
    }
  }, [])

  useLayoutEffect(() => {
    if (!enabled) {
      endGesture()
    }
  }, [enabled, endGesture])

  useEffect(() => () => endGesture(), [endGesture])

  const startGesture = useCallback(
    (event: PointerEvent<HTMLElement>, gestureKind: GestureKind): void => {
      if (
        !enabled ||
        !element ||
        !event.isPrimary ||
        event.button !== 0 ||
        gestureRef.current
      ) {
        return
      }

      const interactive = (event.target as Element).closest(
        'button, a, input, textarea, select, [contenteditable="true"], [data-no-drag]',
      )

      if (
        interactive &&
        interactive !== event.currentTarget &&
        event.currentTarget.contains(interactive)
      ) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      const box = element.getBoundingClientRect()
      gestureRef.current = {
        pointerId: event.pointerId,
        kind: gestureKind,
        x: event.clientX,
        y: event.clientY,
        start: {
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height,
        },
        handle: event.currentTarget,
      }
      event.currentTarget.setPointerCapture(event.pointerId)
      setKind(gestureKind)
    },
    [element, enabled],
  )

  const moveGesture = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      const gesture = gestureRef.current

      if (!gesture || gesture.pointerId !== event.pointerId) {
        return
      }

      const area = viewportArea()
      const { start } = gesture
      const dx = event.clientX - gesture.x
      const dy = event.clientY - gesture.y

      if (gesture.kind === 'drag') {
        onChange(
          clampRectToViewport(
            {
              ...start,
              left: clamp(start.left + dx, area.left, area.right - start.width),
              top: clamp(start.top + dy, area.top, area.bottom - start.height),
            },
            minWidth,
            minHeight,
          ),
        )

        return
      }

      const west = gesture.kind === 'nw' || gesture.kind === 'sw'
      const north = gesture.kind === 'nw' || gesture.kind === 'ne'
      const right = start.left + start.width
      const bottom = start.top + start.height
      const left = west
        ? clamp(start.left + dx, area.left, right - minWidth)
        : start.left

      const nextRight = west
        ? right
        : clamp(right + dx, start.left + minWidth, area.right)

      const top = north
        ? clamp(start.top + dy, area.top, bottom - minHeight)
        : start.top

      const nextBottom = north
        ? bottom
        : clamp(bottom + dy, start.top + minHeight, area.bottom)

      onChange(
        clampRectToViewport(
          {
            left,
            top,
            width: nextRight - left,
            height: nextBottom - top,
          },
          minWidth,
          minHeight,
        ),
      )
    },
    [minHeight, minWidth, onChange],
  )

  const endGestureOnPointer = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      if (gestureRef.current?.pointerId === event.pointerId) {
        endGesture(false)
      }
    },
    [endGesture],
  )

  const onLostPointerCapture = useCallback(
    (event: PointerEvent<HTMLElement>): void => {
      if (event.target !== event.currentTarget) {
        return
      }

      if (gestureRef.current?.pointerId === event.pointerId) {
        endGesture(false)
      }
    },
    [endGesture],
  )

  const gestureProps = {
    onPointerMove: moveGesture,
    onPointerUp: endGestureOnPointer,
    onPointerCancel: endGestureOnPointer,
    onLostPointerCapture,
  }

  return {
    isDragging: kind === 'drag',
    isResizing: kind !== null && kind !== 'drag',
    corner: kind === 'drag' ? null : kind,
    dragHandleProps: {
      ...gestureProps,
      onPointerDown: (event) => startGesture(event, 'drag'),
    },
    getHandleProps: (corner: ResizeCorner): HandleProps => ({
      ...gestureProps,
      onPointerDown: (event) => startGesture(event, corner),
    }),
  }
}
