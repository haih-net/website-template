import type { Context } from 'server/schema/builder'
import { isSudo } from './rules/isSudo'
import { isActive } from './rules/isActive'
import {
  hasDialogueAccess,
  type DialogueAccessArgs,
} from './rules/hasDialogueAccess'

export interface AuthScopes {
  sudo: boolean
  active: boolean
  dialogueAccess: DialogueAccessArgs
}

interface ScopeLoaders {
  sudo: boolean
  active: boolean
  dialogueAccess: (args: DialogueAccessArgs) => Promise<boolean>
}

export function authScopes(ctx: Context): ScopeLoaders {
  return {
    sudo: isSudo(ctx),
    active: isActive(ctx),
    dialogueAccess: (args) => hasDialogueAccess(args, ctx),
  }
}
