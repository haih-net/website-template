import { randomUUID } from 'node:crypto'
import type { Knex } from 'knex'
import type { CodexDialogRecord } from '../interfaces'

export async function saveCodexDialog(
  database: Knex,
  chatDialogueId: string,
  threadId: string,
): Promise<void> {
  await database<CodexDialogRecord>('CodexDialog')
    .insert({
      id: randomUUID(),
      createdAt: new Date(),
      chatDialogueId,
      threadId,
    })
    .onConflict('chatDialogueId')
    .merge(['threadId'])
}
