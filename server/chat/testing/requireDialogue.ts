import type { ChatStorage } from '../storage'

export async function requireDialogue(
  storage: ChatStorage,
  ...args: Parameters<ChatStorage['resolveDialogue']>
): Promise<string> {
  const id = await storage.resolveDialogue(...args)
  if (!id) {
    throw new Error('Тестовый токен не разрешил диалог')
  }
  return id
}
