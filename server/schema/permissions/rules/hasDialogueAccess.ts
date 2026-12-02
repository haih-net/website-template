import type { Context } from 'server/schema/builder'
import { chatStorage } from 'server/chat/storage'

export interface DialogueAccessArgs {
  chatDialogueId: string
  token?: string | null
}

export async function hasDialogueAccess(
  { chatDialogueId, token }: DialogueAccessArgs,
  ctx: Context,
): Promise<boolean> {
  const header = ctx.req?.headers?.['access-token']
  const accessToken = token ?? (typeof header === 'string' ? header : undefined)
  return chatStorage.hasAccess(chatDialogueId, accessToken)
}
