import { signToken } from '../../User/helpers/auth'
import type { TokenRecord } from '../../User/interfaces'
import type { Knex } from 'knex'
import { verifyLegacyCodexToken } from './verifyLegacyCodexToken'
import { readLegacyCodexThread } from './readLegacyCodexThread'
import { ChatStorage } from '../../../../chat/storage'
import { saveCodexDialog } from './saveCodexDialog'
import { lockDatabaseWrite } from '../../../../database/lock'

export async function migrateCodexSession(
  legacyToken: string,
  token: string,
  database: Knex,
  userId?: string,
): Promise<string> {
  const sessionId = verifyLegacyCodexToken(legacyToken)
  if (!sessionId) {
    return token
  }
  const threadId = await readLegacyCodexThread(sessionId)
  if (!threadId) {
    return token
  }
  return database.transaction(async (trx) => {
    await lockDatabaseWrite(trx, `codex-migration:${threadId}`)
    const existing = await trx('CodexDialog')
      .join('ChatDialogue', 'ChatDialogue.id', 'CodexDialog.chatDialogueId')
      .where({ threadId })
      .first<{ tokenId: string }>('ChatDialogue.tokenId')

    const storage = new ChatStorage(trx)
    if (existing) {
      const stored = await trx<TokenRecord>('Token')
        .where({ id: existing.tokenId })
        .whereNull('userId')
        .first()

      if (
        !stored ||
        (stored.expiredAt && stored.expiredAt.getTime() <= Date.now())
      ) {
        return token
      }
      return signToken(stored)
    }
    const chatDialogueId = await storage.resolveDialogue(token, userId)
    if (!chatDialogueId) {
      throw new Error('Недействительный токен доступа')
    }
    await saveCodexDialog(trx, chatDialogueId, threadId)
    return token
  })
}
