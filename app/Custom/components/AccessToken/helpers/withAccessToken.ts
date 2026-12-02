import { CombinedGraphQLErrors } from '@apollo/client'
import type { CreateAccessTokenMutationFn } from 'app/gql/generated'

export const ACCESS_TOKEN: string = 'ACCESS_TOKEN'
export class InvalidAccessTokenError extends Error {}

let pendingToken: Promise<string> | undefined

function waitForToken(
  promise: Promise<string>,
  signal?: AbortSignal,
): Promise<string> {
  signal?.throwIfAborted()
  if (!signal) {
    return promise
  }
  return new Promise((resolve, reject) => {
    const abort = (): void => reject(signal.reason)
    signal.addEventListener('abort', abort, { once: true })
    void promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', abort))
  })
}

async function getAccessToken(
  createAccessToken: CreateAccessTokenMutationFn,
  signal?: AbortSignal,
  rejectedToken?: string,
): Promise<string> {
  signal?.throwIfAborted()
  const existing = localStorage.getItem(ACCESS_TOKEN)
  if (existing?.trim()) {
    return existing
  }
  if (!pendingToken) {
    pendingToken = (async () => {
      const result = await createAccessToken({
        variables: {
          data: {
            legacyChatToken:
              rejectedToken ?? localStorage.getItem('chat_access_token'),
            legacyCodexToken: localStorage.getItem('codex_chat_access_token'),
          },
        },
        context: { fetchOptions: { signal: AbortSignal.timeout(15000) } },
      })

      const token = result.data?.createAccessToken
      if (typeof token !== 'string' || !token.trim()) {
        throw new Error('Сервер не вернул токен доступа')
      }
      localStorage.setItem(ACCESS_TOKEN, token)
      localStorage.removeItem('chat_access_token')
      localStorage.removeItem('codex_chat_access_token')
      return token
    })().finally(() => {
      pendingToken = undefined
    })
  }
  return waitForToken(pendingToken, signal)
}

function isInvalidAccessToken(error: unknown): boolean {
  return (
    error instanceof InvalidAccessTokenError ||
    (CombinedGraphQLErrors.is(error) &&
      error.errors.some(
        ({ extensions }) => extensions?.code === 'INVALID_ACCESS_TOKEN',
      ))
  )
}

export async function withAccessToken<T>(
  createAccessToken: CreateAccessTokenMutationFn,
  operation: (token: string) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  let rejectedToken: string | undefined
  for (let attempt = 0; attempt < 3; attempt += 1) {
    signal?.throwIfAborted()
    let token: string
    try {
      token = await getAccessToken(createAccessToken, signal, rejectedToken)
    } catch (error) {
      if (signal?.aborted || attempt === 2) {
        throw error
      }
      continue
    }
    signal?.throwIfAborted()
    try {
      return await operation(token)
    } catch (error) {
      if (!isInvalidAccessToken(error)) {
        throw error
      }
      rejectedToken = token
      // A late rejection of an old token must not erase a concurrently renewed one.
      if (localStorage.getItem(ACCESS_TOKEN) === token) {
        localStorage.removeItem(ACCESS_TOKEN)
      }
      if (signal?.aborted || attempt === 2) {
        throw error
      }
    }
  }
  throw new Error('Не удалось получить доступ к сайту')
}
