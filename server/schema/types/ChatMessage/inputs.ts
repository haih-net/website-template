import { builder } from '../../builder'

export const chatMessageArgs = builder.args((t) => ({
  chatDialogueId: t.string({ required: true }),
  token: t.string(),
  messageId: t.string({ required: true }),
}))

export const ChatMessageSubmitFeedbackDataInput = builder.inputType(
  'ChatMessageSubmitFeedbackDataInput',
  {
    fields: (t) => ({
      token: t.string({ required: true }),
      requestId: t.string({ required: true }),
      contacts: t.string({ required: true }),
      message: t.string({ required: true }),
    }),
  },
)

export const ChatMessageSendDataInput = builder.inputType(
  'ChatMessageSendDataInput',
  {
    fields: (t) => ({
      token: t.string({ required: true }),
      message: t.string({ required: true }),
      pageUrl: t.string(),
    }),
  },
)
