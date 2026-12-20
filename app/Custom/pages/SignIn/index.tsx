import React, { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useApolloClient } from '@apollo/client/react'
import { useSigninByEmailTokenMutation } from 'app/gql/generated'
import { AuthProviders } from 'app/Custom/components/Auth/AuthProviders'
import { SIGNIN_ENABLED, SIGNUP_ENABLED } from 'app/Custom/interfaces'
import { SignInForm } from 'app/Custom/components/Auth/SignInForm'
import { useAuthedRedirect } from 'app/Custom/components/Auth/hooks/useAuthedRedirect'
import { useAppContext } from 'app/Custom/components/AppContext'
import { SignInPageStyled, SignInRegistrationStyled } from './styles'

type LinkState = 'idle' | 'pending' | 'error'

export const SignInPage: React.FC = () => {
  useAuthedRedirect('/panel/profile')
  const [params] = useSearchParams()
  const { user, userLoading = true } = useAppContext() ?? {}
  const client = useApolloClient()
  const [signinByEmailToken] = useSigninByEmailTokenMutation()
  const emailToken = params.get('emailToken')
  const started = useRef(false)
  const [linkState, setLinkState] = useState<LinkState>('idle')
  const [linkError, setLinkError] = useState<string | null>(null)

  // Ссылка из письма — просто одноразовый JWT: проверяем и сразу открываем сессию.
  useEffect(() => {
    if (!emailToken || started.current) {
      return
    }
    started.current = true
    setLinkState('pending')
    void (async () => {
      try {
        const { data } = await signinByEmailToken({
          variables: { token: emailToken },
        })

        const response = data?.response
        if (!response?.success || !response.token) {
          throw new Error(
            response?.message ?? 'Ссылка недействительна или истекла.',
          )
        }
        localStorage.setItem('token', response.token)
        await client.resetStore()
      } catch (caught) {
        setLinkState('error')
        setLinkError(
          caught instanceof Error
            ? caught.message
            : 'Не удалось войти по ссылке.',
        )
      }
    })()
  }, [emailToken, signinByEmailToken, client])

  if (!SIGNIN_ENABLED) {
    return (
      <SignInPageStyled>
        <h1 tabIndex={-1}>Войти</h1>
        <p role="alert">Извините, авторизация пользователей запрещена</p>
      </SignInPageStyled>
    )
  }

  if (emailToken) {
    return (
      <SignInPageStyled>
        <h1 tabIndex={-1}>Вход по ссылке</h1>
        {linkState !== 'error' && <p role="status">Проверяем ссылку…</p>}
        {linkState === 'error' && (
          <>
            <p role="alert">{linkError ?? 'Ссылка недействительна.'}</p>
            <p>
              <Link to="/signin">Войти другим способом</Link>
            </p>
          </>
        )}
      </SignInPageStyled>
    )
  }

  return (
    <SignInPageStyled>
      <h1 tabIndex={-1}>Войти</h1>
      <p>Войдите в свою учётную запись.</p>
      <SignInForm loading={userLoading || Boolean(user)} />
      <AuthProviders
        referrerToken={params.get('referrerToken')}
        disabled={userLoading || Boolean(user)}
      />
      {SIGNUP_ENABLED && (
        <SignInRegistrationStyled>
          <p>Нет аккаунта?</p>
          <Link to={'/signup' + (params.size ? '?' + params : '')}>
            Создать учётную запись
          </Link>
        </SignInRegistrationStyled>
      )}
    </SignInPageStyled>
  )
}
