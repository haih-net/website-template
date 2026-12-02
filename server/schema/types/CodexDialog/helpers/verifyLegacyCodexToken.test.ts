import { afterEach, describe, expect, it, vi } from 'vitest'
import jwt from 'jsonwebtoken'
import { verifyLegacyCodexToken } from './verifyLegacyCodexToken'

function issueSessionToken(sessionId: string): string {
  return jwt.sign({ sessionId }, 'test-secret-for-codex-sessions', {
    algorithm: 'HS256',
    audience: 'website-codex-chat',
    issuer: 'website-chat',
  })
}

vi.mock('../../../../codex/helpers/connectCodex', () => ({
  codexSecret: () => 'test-secret-for-codex-sessions',
}))
afterEach(() => vi.restoreAllMocks())

describe('проверка старых токенов только для переноса сессий Codex', () => {
  it('разделяет диалоги и отвергает подмену идентификатора', () => {
    const first = issueSessionToken('first')
    const second = issueSessionToken('second')
    expect(verifyLegacyCodexToken(first)).toBe('first')
    expect(verifyLegacyCodexToken(second)).toBe('second')
    const parts = first.split('.')
    parts[1] = Buffer.from(JSON.stringify({ sessionId: 'second' })).toString(
      'base64url',
    )
    expect(verifyLegacyCodexToken(parts.join('.'))).toBeNull()
    expect(verifyLegacyCodexToken(undefined)).toBeNull()
  })

  it('не принимает токены другого назначения даже с той же подписью', () => {
    const token = jwt.sign(
      { sessionId: 'first' },
      'test-secret-for-codex-sessions',
      {
        audience: 'another-service',
        issuer: 'website-chat',
      },
    )

    expect(verifyLegacyCodexToken(token)).toBeNull()
  })
})
