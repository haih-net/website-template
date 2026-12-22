import type * as React from 'react'
import { useEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { ChatProvider } from '../components/Chat/ChatWidget/context'
import { ChatWidget } from '../components/Chat/ChatWidget'
import { ChatContent } from '../components/Chat/ChatWidget/ChatContent'
import { ChatSidebarToggle } from '../components/Chat/ChatWidget/ChatSidebarToggle'
import { useAppContext } from '../components/AppContext'
import { FeedbackForm } from '../components/Feedback'
import { Header } from './Header'
import { Footer } from './Footer'
import { useChatSidebarWidth } from './hooks/useChatSidebarWidth'
import {
  ChatDisplayStyled,
  ChatMainColumnStyled,
  ChatSidebarColumnStyled,
  ChatSidebarResizerStyled,
  CustomLayoutMainStyled,
  CustomLayoutStyled,
} from './styles'

export const Layout: React.FC<React.PropsWithChildren> = ({ children }) => {
  const location = useLocation()
  const action = useNavigationType()
  const previousPath = useRef(location.pathname)
  const appContext = useAppContext()

  // Страница /ai легаси и сама про чат — виджет там не выводим.
  const hasChat = location.pathname !== '/ai'
  const isChatSidebar = hasChat && appContext?.chatDisplayVariant === 'sidebar'

  const chatNode = isChatSidebar ? <ChatContent /> : <ChatWidget />
  const { width, isResizing, resizerProps } = useChatSidebarWidth({
    enabled: isChatSidebar,
  })

  const displayVariant = isChatSidebar ? 'sidebar' : 'widget'

  useEffect(() => {
    if (previousPath.current !== location.pathname && action !== 'POP') {
      document
        .querySelector<HTMLElement>('#main-content h1')
        ?.focus({ preventScroll: true })
    }
    previousPath.current = location.pathname
  }, [location.pathname, action])

  return (
    <ChatProvider>
      <ChatDisplayStyled
        data-variant={displayVariant}
        data-resizing={isResizing}
      >
        <ChatMainColumnStyled data-variant={displayVariant}>
          <CustomLayoutStyled>
            <a className="skip-link" href="#main-content">
              К содержимому
            </a>
            <Header />
            <CustomLayoutMainStyled id="main-content" tabIndex={-1}>
              {children}
            </CustomLayoutMainStyled>
            <Footer />
            <FeedbackForm />
            {hasChat && !isChatSidebar && chatNode}
          </CustomLayoutStyled>
        </ChatMainColumnStyled>
        {isChatSidebar && (
          <>
            <ChatSidebarResizerStyled
              {...resizerProps}
              data-dragging={isResizing}
              data-testid="chat-sidebar-resizer"
              role="separator"
              aria-orientation="vertical"
              aria-label="Изменить ширину чата"
            />
            <ChatSidebarColumnStyled
              data-testid="chat-sidebar"
              style={{ width }}
            >
              <ChatSidebarToggle placement="sidebar" />
              {chatNode}
            </ChatSidebarColumnStyled>
          </>
        )}
      </ChatDisplayStyled>
    </ChatProvider>
  )
}
