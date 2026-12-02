import { builder } from '../../../builder'
import { AccessTokenCreateDataInput } from '../inputs'
import { createToken } from '../helpers/auth'
import { exchangeLegacyChatToken } from '../helpers/exchangeLegacyChatToken'
import { migrateCodexSession } from '../../CodexDialog/helpers/migrateCodexSession'
import { logDevError } from '../../../../errorLogging'

builder.mutationField('createAccessToken', (t) =>
  t.string({
    nullable: false,
    args: { data: t.arg({ type: AccessTokenCreateDataInput }) },
    resolve: async (_root, { data }, ctx): Promise<string> => {
      try {
        const legacy = data?.legacyChatToken
        const token =
          (legacy ? await exchangeLegacyChatToken(legacy, ctx.db) : null) ??
          (await createToken(ctx.currentUser, ctx.db))

        if (data?.legacyCodexToken) {
          return await migrateCodexSession(
            data.legacyCodexToken,
            token,
            ctx.db,
            ctx.currentUser?.id,
          )
        }
        return token
      } catch (error) {
        logDevError('chat.create_token', error)
        throw new Error('Не удалось получить доступ к сайту', { cause: error })
      }
    },
  }),
)
