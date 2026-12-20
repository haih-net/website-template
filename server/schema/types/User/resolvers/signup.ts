import { builder, type Context } from '../../../builder'
import { AuthPayload, UserSignupDataInput } from '../inputs'
import { createToken } from '../helpers/auth'
import { checkReferrerToken } from '../helpers/checkReferrerToken'
import { insertUser } from '../helpers/insertUser'
import { isContactConfirmationEnabled } from '../helpers/contacts'
import {
  sendContactConfirmation,
  toEmailDeliveryError,
} from '../helpers/contactConfirmation'

export async function signup(
  data: typeof UserSignupDataInput.$inferInput,
  ctx: Context,
): Promise<{ success: boolean; message: string | null; token: string }> {
  if (ctx.currentUser) {
    throw new Error('Вы уже вошли в учётную запись')
  }
  // Пустая стратегия означает, что регистрация на сайте запрещена.
  if (!process.env.NEXT_PUBLIC_SITE_SIGNUP_STRATEGY) {
    throw new Error('Регистрация пользователей запрещена')
  }
  const { referrerToken, ...profile } = data
  const referrerId = await checkReferrerToken(referrerToken, ctx.db)
  const result = await ctx.db.transaction(async (db) => {
    const user = await insertUser(db, profile, referrerId)
    return { user, token: await createToken(user, db) }
  })

  // Флаг включает только отправку письма и предупреждение в UI.
  if (isContactConfirmationEnabled() && result.user.email) {
    try {
      await sendContactConfirmation(ctx.db, result.user, ctx.req)
    } catch (error) {
      throw toEmailDeliveryError(
        error,
        'Аккаунт создан, но письмо с подтверждением не отправлено:',
      )
    }
  }
  return { success: true, message: null, token: result.token }
}
builder.mutationField('signup', (t) =>
  t.field({
    type: AuthPayload,
    args: { data: t.arg({ type: UserSignupDataInput, required: true }) },
    resolve: (_root, { data }, ctx) => signup(data, ctx),
  }),
)
