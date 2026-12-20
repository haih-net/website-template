import { useCallback, useEffect, useRef, useState } from 'react'
import type * as React from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { AlertCircle, LogIn, MessageCircle } from 'lucide-react'
import {
  HeaderActionsStyled,
  HeaderInnerStyled,
  HeaderLogoStyled,
  HeaderNavStyled,
  HeaderStyled,
} from './styles'
import { SignOutButton } from '../../components/Auth/SignOutButton'
import { SIGNIN_ENABLED } from 'app/Custom/interfaces'
import { theme } from '../../theme'
import { useAppContext } from 'app/Custom/components/AppContext'
import { UserAvatar } from 'app/Custom/components/UserAvatar'
import { CallsHeader } from 'app/Custom/components/Calls/CallsHeader'
import { SeparatorStyled } from 'app/Custom/components/Separator/styles'
import { Button } from 'app/Custom/components/Button'
import { isContactConfirmationEnabled } from 'app/Custom/helpers/contactConfirmation'

export const Header: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const accountMenu = useRef<HTMLDetailsElement>(null)
  const header = useRef<HTMLElement>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, userLoading = true, openFeedback } = useAppContext() ?? {}

  const handleFeedback = useCallback(() => {
    openFeedback?.()
    setIsOpen(false)
  }, [openFeedback])

  const closeMenu = useCallback(() => {
    setIsOpen(false)
    if (accountMenu.current) {
      accountMenu.current.open = false
    }
  }, [])

  useEffect(() => {
    closeMenu()
  }, [location.key, closeMenu])

  const openProfile = useCallback(() => {
    closeMenu()
    void navigate('/panel/profile')
  }, [closeMenu, navigate])

  const emailConfirmationPending =
    isContactConfirmationEnabled() &&
    Boolean(user?.email) &&
    user?.emailConfirmed === false

  const toggleMenu = useCallback(() => setIsOpen((previous) => !previous), [])
  const handleBlur = useCallback((event: React.FocusEvent<HTMLElement>) => {
    if (
      !event.currentTarget.contains(event.relatedTarget) &&
      event.relatedTarget !== toggle.current
    ) {
      setIsOpen(false)
    }
  }, [])

  useEffect(() => {
    if (!isOpen) {
      return
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
        toggle.current?.focus()
      }
    }

    const onPointer = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !header.current?.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    const media = window.matchMedia(`(min-width: ${theme.breakpoints.sm}px)`)
    const onResize = () => {
      if (media.matches) {
        setIsOpen(false)
      }
    }

    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    media.addEventListener('change', onResize)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
      media.removeEventListener('change', onResize)
    }
  }, [isOpen])

  useEffect(() => {
    const closeAccount = (event: PointerEvent): void => {
      if (
        event.target instanceof Node &&
        accountMenu.current &&
        !accountMenu.current.contains(event.target)
      ) {
        accountMenu.current.open = false
      }
    }

    const onEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && accountMenu.current?.open) {
        accountMenu.current.open = false
        accountMenu.current.querySelector('summary')?.focus()
      }
    }

    document.addEventListener('pointerdown', closeAccount)
    document.addEventListener('keydown', onEscape)
    return () => {
      document.removeEventListener('pointerdown', closeAccount)
      document.removeEventListener('keydown', onEscape)
    }
  }, [])

  return (
    <HeaderStyled ref={header}>
      <HeaderInnerStyled>
        <Link to={'/'} title="На главную" style={{ display: 'contents' }}>
          <HeaderLogoStyled src="/logo.png" />
        </Link>

        <HeaderNavStyled
          id="main-navigation"
          aria-label="Основная навигация"
          data-open={isOpen}
          onBlur={handleBlur}
        >
          {user?.sudo === true && (
            <>
              <Link
                to="/calls"
                onClick={closeMenu}
                aria-current={
                  location.pathname.startsWith('/calls') ? 'page' : undefined
                }
              >
                Видеозвонки
              </Link>
              <Link
                to="/docs"
                onClick={closeMenu}
                aria-current={
                  location.pathname.startsWith('/docs') ? 'page' : undefined
                }
              >
                Документация
              </Link>
            </>
          )}
          {/* <Link
            to="/users"
            onClick={closeMenu}
            aria-current={
              location.pathname.startsWith('/users') ? 'page' : undefined
            }
          >
            Пользователи
          </Link> */}

          <SeparatorStyled />

          <button
            type="button"
            className="feedback-button"
            onClick={handleFeedback}
            disabled={!openFeedback}
          >
            <MessageCircle size={16} aria-hidden="true" />
            Написать мне
          </button>
          {!userLoading &&
            (user ? (
              <details className="account-menu" ref={accountMenu}>
                <summary
                  aria-label={`Меню пользователя: ${user.fullname || user.username || 'Мой аккаунт'}`}
                >
                  <UserAvatar user={user} />
                  <span className="account-name">
                    {user.fullname || user.username || 'Мой аккаунт'}
                  </span>
                  <svg
                    className="account-chevron"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </summary>
                <div className="account-dropdown">
                  <p>{user.sudo ? 'Администратор' : 'Мой аккаунт'}</p>
                  <Link to="/panel/profile" onClick={closeMenu}>
                    Мой профиль
                  </Link>
                  {user.sudo && (
                    <>
                      <Link to="/users" onClick={closeMenu}>
                        Пользователи
                      </Link>
                      <Link to="/admin-panel" onClick={closeMenu}>
                        Админка
                      </Link>
                    </>
                  )}
                  <SignOutButton variant="ghost" />
                </div>
              </details>
            ) : (
              SIGNIN_ENABLED && (
                <Link className="signin-link" to="/signin" onClick={closeMenu}>
                  <LogIn size={16} aria-hidden="true" /> Войти
                </Link>
              )
            ))}
        </HeaderNavStyled>
        <HeaderActionsStyled>
          <CallsHeader />
          <button
            ref={toggle}
            type="button"
            className="menu-toggle"
            aria-label={isOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={isOpen}
            aria-controls="main-navigation"
            onClick={toggleMenu}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path
                d={isOpen ? 'M18 6 6 18M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'}
              />
            </svg>
          </button>
          {!userLoading && emailConfirmationPending && (
            <Button
              variant="warning"
              size="icon"
              className="email-confirmation-button"
              title="Подтвердите email"
              aria-label="Подтвердите email"
              onClick={openProfile}
            >
              <AlertCircle size={20} aria-hidden="true" />
            </Button>
          )}
        </HeaderActionsStyled>
      </HeaderInnerStyled>
    </HeaderStyled>
  )
}
