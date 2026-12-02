import type React from 'react'
import { Link, useParams } from 'react-router'
import { Dialogue } from '../Dialogue'
import {
  AdminChatDialoguePageViewHeaderStyled,
  AdminChatDialoguePageViewStyled,
} from './styles'

export const AdminChatDialoguePageView: React.FC = () => {
  const { chatDialogueId } = useParams<{ chatDialogueId: string }>()
  return (
    <AdminChatDialoguePageViewStyled>
      <AdminChatDialoguePageViewHeaderStyled>
        <h1 tabIndex={-1}>Диалог чат-помощника</h1>

        <nav aria-label="Навигация по админке">
          <Link to="/admin-panel">Админка</Link>
          <Link to="/admin-panel/chat/dialogues">← Диалоги чата</Link>
          <Link to="/admin-panel/chat/messages">← Сообщения чата</Link>
        </nav>
      </AdminChatDialoguePageViewHeaderStyled>
      {chatDialogueId && /^[a-f0-9]{48}$/.test(chatDialogueId) ? (
        <Dialogue chatDialogueId={chatDialogueId} />
      ) : (
        <p role="alert">Некорректный идентификатор диалога</p>
      )}
    </AdminChatDialoguePageViewStyled>
  )
}
