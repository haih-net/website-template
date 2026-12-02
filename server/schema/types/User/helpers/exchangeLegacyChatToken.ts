import { createHash } from 'node:crypto'
import type { Knex } from 'knex'
import type { TokenRecord } from '../interfaces'
import { signToken } from './auth'

export async function exchangeLegacyChatToken(
  token: string,
  db: Knex,
): Promise<string | null> {
  if (!/^[a-f0-9]{48}\.[a-f0-9]{64}$/.test(token)) {
    return null
  }
  const id = createHash('sha256').update(token).digest('hex')
  const stored = await db<TokenRecord>('Token')
    .where({ id })
    .whereNull('userId')
    .first()

  if (
    !stored ||
    (stored.expiredAt && stored.expiredAt.getTime() <= Date.now())
  ) {
    return null
  }
  return signToken(stored)
}
