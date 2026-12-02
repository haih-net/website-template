import type { AgentStorage } from '../agent/context'
import type { StoredMessage } from '../storage'

export class MemoryStorage implements AgentStorage {
  readonly messages = new Map<string, StoredMessage[]>()
  readonly values = new Map<string, string>()

  async resolveDialogue(token: string | undefined): Promise<string | null> {
    return token === 'test-token' ? 'same-dialogue' : null
  }

  async read(chatDialogueId: string): Promise<StoredMessage[]> {
    return [...(this.messages.get(chatDialogueId) ?? [])]
  }

  async append(chatDialogueId: string, message: StoredMessage): Promise<void> {
    const messages = this.messages.get(chatDialogueId) ?? []
    messages.push(message)
    this.messages.set(chatDialogueId, messages)
  }
}
