import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import type { Knex } from 'knex'
import type { TokenRecord, UserRecord } from '../interfaces'

export function jwtSecret(): string {
  const secret = process.env.JWT_SECRET
  if (!secret) {
    throw new Error('Переменная окружения JWT_SECRET не задана')
  }
  return secret
}

export function signToken(token: Pick<TokenRecord, 'id' | 'userId'>): string {
  return jwt.sign(
    { userId: token.userId, type: 'Auth', tokenId: token.id },
    jwtSecret(),
    { algorithm: 'HS256' },
  )
}

export async function createToken(
  user: UserRecord | null,
  db: Knex,
): Promise<string> {
  const record: TokenRecord = {
    id: randomUUID(),
    userId: user?.id ?? null,
    createdAt: new Date(),
    expiredAt: null,
  }

  const token = signToken(record)
  await db<TokenRecord>('Token').insert(record)
  return token
}

export async function verifyToken(
  token: string | null | undefined,
  db: Knex,
): Promise<TokenRecord | null> {
  if (!token) {
    return null
  }
  const secret = jwtSecret()
  let payload: jwt.JwtPayload | string
  try {
    payload = jwt.verify(token, secret, { algorithms: ['HS256'] })
  } catch {
    return null
  }
  if (
    typeof payload === 'string' ||
    payload.type !== 'Auth' ||
    typeof payload.tokenId !== 'string' ||
    (payload.userId !== null && typeof payload.userId !== 'string')
  ) {
    return null
  }
  const stored = await db<TokenRecord>('Token')
    .where({ id: payload.tokenId, userId: payload.userId })
    .first()

  if (
    !stored ||
    (stored.expiredAt && stored.expiredAt.getTime() <= Date.now())
  ) {
    return null
  }
  return stored
}

export async function authenticate(
  token: string,
  db: Knex,
): Promise<UserRecord | null> {
  const stored = await verifyToken(token, db)
  if (!stored?.userId) {
    return null
  }
  const user = await db<UserRecord>('User').where({ id: stored.userId }).first()
  return user && user.status !== 'blocked' ? user : null
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export async function comparePassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash)
}
