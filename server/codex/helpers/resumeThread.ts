import type { CodexConnection } from './connectCodex'

/** Возвращает false только для отсутствующего rollout, до запуска нового turn. */
export async function resumeThread(
  client: CodexConnection,
  threadId: string,
  options: { baseInstructions?: string } = {},
): Promise<boolean> {
  try {
    await client.request('thread/resume', {
      ...options,
      threadId,
      excludeTurns: true,
    })
    return true
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === `no rollout found for thread id ${threadId}`
    ) {
      return false
    }
    throw error
  }
}
