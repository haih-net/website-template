export const AUTH_PROVIDERS_METAMASK_ENABLED =
  process.env.PUBLIC_AUTH_PROVIDERS_METAMASK_ENABLED === 'true'

/**
 * Стратегия регистрации: ANY — открытая, INVITE — только по токену приглашения.
 * Пустое значение (переменная не задана) означает, что регистрация запрещена.
 */
export const SIGNUP_STRATEGY: string =
  import.meta.env.NEXT_PUBLIC_SITE_SIGNUP_STRATEGY || ''

/** Регистрация разрешена только при явно заданной стратегии. */
export const SIGNUP_ENABLED = SIGNUP_STRATEGY !== ''

/** Токен приглашения обязателен во всех режимах, кроме открытого. */
export const SIGNUP_INVITATION_REQUIRED =
  SIGNUP_ENABLED && SIGNUP_STRATEGY !== 'ANY'

/** Авторизация включена только при явном значении true. */
export const SIGNIN_ENABLED =
  import.meta.env.NEXT_PUBLIC_SITE_SIGNIN_ENABLED === 'true'
