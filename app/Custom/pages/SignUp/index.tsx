import type * as React from 'react'
import { Link } from 'react-router'
import { SIGNIN_ENABLED, SIGNUP_ENABLED } from 'app/Custom/interfaces'
import { SignUpForm } from 'app/Custom/components/Auth/SignUpForm'
import { useAuthedRedirect } from 'app/Custom/components/Auth/hooks/useAuthedRedirect'
import { useAppContext } from 'app/Custom/components/AppContext'
import { SignUpPageStyled } from './styles'
export const SignUpPage: React.FC = () => {
  useAuthedRedirect('/')
  const { user, userLoading = true } = useAppContext() ?? {}

  if (!SIGNUP_ENABLED) {
    return (
      <SignUpPageStyled>
        <h1>Регистрация</h1>
        <p role="alert">Извините, регистрация пользователей запрещена</p>
        {SIGNIN_ENABLED && (
          <p>
            <Link to="/signin">Уже есть учётная запись? Войти</Link>
          </p>
        )}
      </SignUpPageStyled>
    )
  }

  return (
    <SignUpPageStyled>
      <h1>Регистрация</h1>
      <SignUpForm loading={userLoading || Boolean(user)} />
      <p>
        <Link to="/signin">Уже есть учётная запись? Войти</Link>
      </p>
    </SignUpPageStyled>
  )
}
