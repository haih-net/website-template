import jwt from 'jsonwebtoken'
import { codexSecret } from '../../../../codex/helpers/connectCodex'

export function verifyLegacyCodexToken(
  token: string | undefined,
): string | null {
  if (!token) {
    return null
  }
  try {
    const payload = jwt.verify(token, codexSecret(), {
      algorithms: ['HS256'],
      audience: 'website-codex-chat',
      issuer: 'website-chat',
    })

    return typeof payload !== 'string' && typeof payload.sessionId === 'string'
      ? payload.sessionId
      : null
  } catch {
    return null
  }
}
