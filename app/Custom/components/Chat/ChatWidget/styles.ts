import { styled } from '@linaria/react'
import { theme } from '../../../theme'
import { CHAT_FLOATING_BREAKPOINT } from './interfaces'

export const ChatWidgetContainer = styled.div`
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 1000;
`

export const ChatContentContainer = styled.div`
  display: grid;
  flex: 1;
  min-height: 0;
  overflow: auto;
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  box-sizing: border-box;

  /* 
    This is so the scroll is inside the container, not the entire view
  */
  height: 100%;
  overflow: auto;

  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr) auto auto;
  @media (min-width: 768px) {
    grid-template-rows: minmax(0, 1fr) auto 1fr;
  }
  &[data-has-messages='true'] {
    grid-template-rows: minmax(0, 1fr) auto;
    align-content: start;
  }
`

export const ChatWindow = styled.div`
  position: fixed;
  z-index: 1000;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 100%;
  max-height: 100dvh;
  border-radius: 0;
  background: #ffffff;
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.15),
    0 0 0 1px rgba(0, 0, 0, 0.05);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: chatFadeIn 0.2s ease-out;

  &[data-resizing='true'] {
    user-select: none;
  }
  @keyframes chatFadeIn {
    from {
      opacity: 0;
      transform: translateY(20px) scale(0.95);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  @media (min-width: ${CHAT_FLOATING_BREAKPOINT}px) {
    top: auto;
    left: auto;
    bottom: 20px;
    right: 20px;
    width: 380px;
    height: min(500px, calc(100dvh - 80px));
    max-height: calc(100dvh - 80px);
    border-radius: 16px;
    &[data-expanded='true'] {
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      width: 100%;
      height: 100%;
      max-height: 100dvh;
      border-radius: 0;
    }
  }
`

export const ResizeHandle = styled.div`
  position: absolute;
  width: 20px;
  height: 20px;
  z-index: 2;
  touch-action: none;

  &[data-corner='nw'] {
    top: 0;
    left: 0;
    cursor: nwse-resize;
  }

  &[data-corner='ne'] {
    top: 0;
    right: 0;
    cursor: nesw-resize;
  }

  &[data-corner='sw'] {
    bottom: 0;
    left: 0;
    cursor: nesw-resize;
  }

  &[data-corner='se'] {
    bottom: 0;
    right: 0;
    cursor: nwse-resize;
  }
`

export const ChatHeader = styled.div`
  &[data-draggable='true'] {
    cursor: grab;
    touch-action: none;
    user-select: none;
  }

  &[data-dragging='true'] {
    cursor: grabbing;
  }

  padding: 16px 20px;
  background: #f9fafb;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid #e5e7eb;
`

export const ChatTitle = styled.h3`
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: #1f2937;
`

export const HeaderButtons = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`

export const HeaderButton = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6b7280;
  transition: color 0.2s;

  &:hover {
    color: #1f2937;
  }

  svg {
    width: 20px;
    height: 20px;
  }
`

export const ExpandButton = styled(HeaderButton)`
  display: none;

  @media (min-width: ${theme.breakpoints.xs}px) {
    display: flex;
  }
`

export const CloseButton = styled(HeaderButton)``

export const ChatMessages = styled.div`
  box-sizing: border-box;
  flex: 1;
  overflow-y: auto;
  overflow-anchor: none;
  padding: 24px;
  padding-bottom: calc(24px + var(--chat-response-space, 0px));

  > * {
    flex-shrink: 0;
  }
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0 auto;
  width: 100%;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba(0, 0, 0, 0.1);
    border-radius: 3px;
  }

  &::-webkit-scrollbar-thumb:hover {
    background: rgba(0, 0, 0, 0.2);
  }
`

export const ChatInputContainer = styled.div`
  box-sizing: border-box;
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 16px 24px 24px;
  background: transparent;
  grid-row: 2;
`

export const ChatForm = styled.form`
  display: flex;
  gap: 12px;
  align-items: center;
  margin: 0 auto;
  background: #ffffff;
  border-radius: 24px;
  padding: 8px 8px 8px 16px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  border: 1px solid rgba(0, 0, 0, 0.06);
`

export const ChatTextarea = styled.textarea`
  flex: 1;
  min-width: 0;
  padding: 12px 0;
  border: none;
  border-radius: 0;
  background: transparent;
  color: #1f2937;
  font-size: 1rem;
  font-family: inherit;
  resize: none;
  min-height: 24px;
  max-height: 200px;
  line-height: 1.5;

  &::placeholder {
    color: #9ca3af;
  }
`

export const SendButton = styled.button`
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 50%;
  background: #9ca3af;
  &[data-has-text='true'] {
    background: #1f2937;
  }
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  font-size: 0;

  &:hover {
    background: #6b7280;
    &[data-has-text='true'] {
      background: #374151;
    }
    transform: scale(1.05);
  }

  svg {
    width: 20px;
    height: 20px;
    fill: #fff;
    margin-left: 2px;
  }
`

export const StopButton = styled.button`
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 50%;
  background: #1f2937;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
  font-size: 0;

  &:hover {
    background: #374151;
    transform: scale(1.05);
  }

  svg {
    width: 20px;
    height: 20px;
    fill: #fff;
  }
`

export const TypingIndicator = styled.div`
  display: flex;
  gap: 5px;
  padding: 14px 18px;
  align-self: flex-start;
  background: #ffffff;
  border-radius: 20px;
  border-bottom-left-radius: 6px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);

  span {
    width: 8px;
    height: 8px;
    background: #9ca3af;
    border-radius: 50%;
    animation: bounce 1.4s infinite ease-in-out both;

    &:nth-child(1) {
      animation-delay: -0.32s;
    }
    &:nth-child(2) {
      animation-delay: -0.16s;
    }
  }

  @keyframes bounce {
    0%,
    80%,
    100% {
      transform: scale(0);
    }
    40% {
      transform: scale(1);
    }
  }
`

export const WelcomeMessage = styled.div`
  text-align: center;
  padding: 48px 24px;
  color: #6b7280;
  font-size: 1rem;
  line-height: 1.6;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  grid-row: 1;

  h4 {
    color: #1f2937;
    margin: 0 0 12px;
    font-size: 1.75rem;
    font-weight: 600;
  }

  p {
    max-width: 400px;
  }
`

export const ChatButton = styled.button`
  min-height: 52px;
  padding: 14px 20px;
  gap: 10px;
  border-radius: ${theme.radii.full};
  background: ${theme.colors.primary};
  color: ${theme.colors.text.light};
  font: 700 16px/1.25 ${theme.font};
  white-space: nowrap;

  @media (min-width: ${theme.breakpoints.xs}px) {
    min-height: 60px;
    padding: 16px 26px;
    font-size: 18px;
  }
  border: 1px solid transparent;
  cursor: grab;
  touch-action: none;
  user-select: none;

  &[data-dragging='true'] {
    cursor: grabbing;
    animation: none;
  }
  display: flex;
  &[data-open='true'] {
    visibility: hidden;
    pointer-events: none;
  }
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px
    color-mix(in srgb, ${theme.colors.primary} 24%, transparent);
  transition:
    transform 0.2s,
    box-shadow 0.2s;

  &[data-animated='true'] {
    animation: chatButtonPulse 2.6s ease-in-out infinite;
  }

  @keyframes chatButtonPulse {
    0%,
    100% {
      box-shadow:
        0 8px 24px color-mix(in srgb, ${theme.colors.primary} 24%, transparent),
        0 0 0 0 color-mix(in srgb, ${theme.colors.primary} 30%, transparent);
    }
    50% {
      box-shadow:
        0 10px 28px color-mix(in srgb, ${theme.colors.primary} 30%, transparent),
        0 0 0 12px color-mix(in srgb, ${theme.colors.primary} 0%, transparent);
    }
  }

  &:focus-visible {
    border-color: ${theme.colors.primary};
  }

  &:hover:not(:disabled) {
    background: color-mix(in srgb, ${theme.colors.primary} 80%, black);
    box-shadow: 0 6px 16px
      color-mix(in srgb, ${theme.colors.primary} 32%, transparent);
  }

  &:disabled {
    cursor: wait;
    opacity: 0.65;
  }

  &[aria-busy='true'] svg {
    animation: chatButtonLoading 1s ease-in-out infinite alternate;
  }

  @keyframes chatButtonLoading {
    from {
      opacity: 0.35;
      transform: scale(0.85);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &[data-animated='true'],
    &[aria-busy='true'] svg {
      animation: none;
    }
  }

  svg {
    width: 24px;
    height: 24px;
    flex-shrink: 0;
    display: block;
  }
`

export const SidebarToggleButton = styled.button`
  align-items: center;
  justify-content: center;
  padding: 4px;
  border: none;
  background: none;
  color: #6b7280;
  cursor: pointer;
  transition: color 0.2s;

  &:hover {
    color: #1f2937;
  }

  svg {
    display: block;
    width: 20px;
    height: 20px;
  }

  /* В мобильном режиме виджет занимает весь экран — сайдбар там не нужен. */
  &[data-placement='header'] {
    display: none;

    @media (min-width: ${CHAT_FLOATING_BREAKPOINT}px) {
      display: flex;
    }
  }

  &[data-placement='sidebar'] {
    display: flex;
    position: absolute;
    top: 12px;
    right: 12px;
    z-index: 2;
    padding: 8px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.92);
    box-shadow: 0 1px 6px rgba(0, 0, 0, 0.12);
  }

  &[data-active='true'] {
    color: ${theme.colors.primary};
  }
`
