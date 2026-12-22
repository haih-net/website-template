import { styled } from '@linaria/react'
import { theme } from '../theme'

export const CustomLayoutSectionStyled = styled.section`
  display: contents;
`

export const CustomLayoutGridStyled = styled.section`
  display: grid;
  grid-template-columns: 1fr;
  gap: 18px;

  @media (min-width: ${theme.breakpoints.xs}px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (min-width: ${theme.breakpoints.sm}px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 24px;
  }
`

export const CustomLayoutMainStyled = styled.main`
  flex: 1;
  width: 100%;
  min-width: 0;
  max-width: 1328px;
  min-height: 0;
  padding: 44px 24px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;

  @media (min-width: ${theme.breakpoints.sm}px) {
    padding: 64px 40px;
  }
`

export const CustomLayoutStyled = styled.div`
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  color: ${theme.colors.foreground};
  background: ${theme.backgrounds.page};
  .ai-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    border: 1px solid transparent;
    border-radius: 10px;
    padding: 14px 20px;
    background: ${theme.colors.primary};
    color: #fff;
    font-size: 14px;
    font-weight: 700;
    line-height: 1.4;
    transition: background 0.2s;
    text-decoration: none;
  }
  .ai-button:hover {
    background: #28583f;
    text-decoration: none;
  }
  .skip-link {
    position: absolute;
    top: -100px;
    left: 20px;
    padding: 12px 20px;
    background: white;
    z-index: 1100;
  }
  .skip-link:focus {
    top: 12px;
  }
`

// Обычный режим — обёртка прозрачна для потока, сайбар-режим — две колонки на высоту окна.
export const ChatDisplayStyled = styled.div`
  display: contents;

  &[data-variant='sidebar'] {
    display: flex;
    height: 100dvh;
    overflow: hidden;

    &[data-resizing='true'] {
      user-select: none;
    }
  }
`

export const ChatMainColumnStyled = styled.div`
  display: contents;

  &[data-variant='sidebar'] {
    display: block;
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    overflow: auto;
  }
`

export const ChatSidebarColumnStyled = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  height: 100%;
  overflow: hidden;
  background: ${theme.backgrounds.paper};
`

export const ChatSidebarResizerStyled = styled.div`
  position: relative;
  flex: 0 0 auto;
  width: 8px;
  cursor: col-resize;
  touch-action: none;

  &::after {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 1px;
    transform: translateX(-50%);
    background: ${theme.colors.border};
    transition: background 0.15s;
  }

  &:hover::after,
  &[data-dragging='true']::after {
    width: 2px;
    background: ${theme.colors.primary};
  }
`
