import { useChatMessagesQuery } from 'app/gql/generated'
import { ChatMessage } from './ChatMessage'

export const Dialogue: React.FC<{ chatDialogueId: string }> = ({
  chatDialogueId,
}) => {
  const { data, loading, error } = useChatMessagesQuery({
    variables: { chatDialogueId },
    fetchPolicy: 'network-only',
  })

  return (
    <>
      <code>{chatDialogueId}</code>
      {loading && <p role="status">Загрузка диалога…</p>}
      {error && <p role="alert">Не удалось загрузить диалог</p>}
      {data?.chatMessages.length === 0 && <p>В диалоге пока нет сообщений</p>}
      {data?.chatMessages.map((message, index) => (
        <ChatMessage key={message.id ?? `legacy-${index}`} message={message} />
      ))}
    </>
  )
}
