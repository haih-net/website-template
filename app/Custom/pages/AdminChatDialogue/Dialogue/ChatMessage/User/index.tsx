import { UserLink } from 'app/Custom/components/Link/User'
import { ChatMessageFragment, useUserQuery } from 'app/gql/generated'
import React from 'react'
import { ChatMessageRole } from '../ChatMessageRole'

type ChatMessageUserProps = {
  // userId: string
  message: ChatMessageFragment
}

export const ChatMessageUser: React.FC<ChatMessageUserProps> = ({
  message,
}) => {
  const { userId, role } = message

  const response = useUserQuery({
    variables: {
      where: {
        id: userId,
      },
    },
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    skip: !userId,
  })

  const user = response.data?.object

  return user ? <UserLink user={user} /> : <ChatMessageRole role={role} />
}
