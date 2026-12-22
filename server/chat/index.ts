import { createContext } from '../context'
import express, { type Express, type Request, type Response } from 'express'
import { logDevError } from '../errorLogging'
import { getSiteOrigin } from '../helpers/getSiteOrigin'
import { ChatStorage, chatStorage } from './storage'
import { createChatMessages } from './messages'
import { parsePageUrl } from './pageContext'
import { ChatAgent } from './agent/ChatAgent'
import { createAgentContext } from './agent/context'
import { CLIENT_DISCONNECT, createChatResponse } from './http/response'

type setupChatProps = {
  app: Express
  storage: ChatStorage | undefined
}

export const setupChat = ({
  app,
  storage = chatStorage,
}: setupChatProps): void => {
  const chatMessages = createChatMessages({ storage, sendNotify: undefined })
  const agent = new ChatAgent()
  app.post(
    '/api/chat',
    express.json({ limit: '256kb' }),
    async (req: Request, res: Response): Promise<void> => {
      res.setHeader('Cache-Control', 'no-store, no-transform')
      let chatDialogueId: string | undefined
      const token = req.get('access-token')
      if (
        typeof req.body?.message !== 'string' ||
        !req.body.message.trim() ||
        req.body.message.length > 16000
      ) {
        res.status(400).json({ error: 'Некорректное сообщение' })
        return
      }
      if (
        req.body.stream !== undefined &&
        typeof req.body.stream !== 'boolean'
      ) {
        res.status(400).json({ error: 'Некорректный режим ответа' })
        return
      }
      const stream: boolean = req.body.stream ?? true
      const pageUrl = parsePageUrl(req.get('X-Chat-Page-Url'))
      const origin = getSiteOrigin(req)

      const controller = new AbortController()
      const disconnect = (): void =>
        controller.abort(new Error(CLIENT_DISCONNECT))

      res.on('close', disconnect)
      const delivery = createChatResponse(res, stream, controller.signal)
      try {
        const { currentUser } = await createContext(req, storage.database)
        const context = createAgentContext({
          userId: currentUser?.id,
          user: currentUser ?? undefined,
          storage,
          pageUrl,
          authorization: req.headers.authorization,
          signal: controller.signal,
          endpoint: `http://127.0.0.1:${req.socket.localPort}/api`,
          receive: (message, context) =>
            chatMessages.receive(context.chatDialogueId, message, origin),
        })

        const result = await agent.run(req.body.message, token, context, {
          stream,
          onEvent: async (event, signal) => {
            if (event.type === 'authenticated') {
              chatDialogueId = event.chatDialogueId
            }
            await delivery.event(event, signal)
          },
          diagnostics: () => ({ headersSent: res.headersSent }),
        })

        try {
          await delivery.finish(result)
        } catch (error) {
          logDevError('chat.request', error, {
            chatDialogueId,
            answerId: result.id,
            stage: stream ? 'finish_stream' : 'finish_json',
            headersSent: res.headersSent,
            usage: result.usage,
          })
          throw error
        }
      } catch (error) {
        delivery.fail(error, { chatDialogueId, endpoint: 'chat' })
      } finally {
        res.off('close', disconnect)
        controller.abort()
      }
    },
  )
}
