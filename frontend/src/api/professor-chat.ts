import client from './client'
import { postSSE, type SSEEvent } from '@/lib/sse'

export interface ProfChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface RoleChatStreamHandlers {
  onToken: (token: string) => void
  onDone?: (data: { tools_called?: number; processing_time_ms?: number }) => void
}

/** Stream a professor assistant reply token-by-token over SSE. */
export const streamProfessorChat = async (
  message: string,
  history: ProfChatTurn[],
  handlers: RoleChatStreamHandlers,
  signal?: AbortSignal,
): Promise<void> => {
  await postSSE(
    '/api/professors/me/chat/stream',
    { message, history },
    (ev: SSEEvent) => {
      if (ev.type === 'token') handlers.onToken(ev.data)
      else if (ev.type === 'done') handlers.onDone?.(ev.data as { tools_called?: number; processing_time_ms?: number })
    },
    { signal },
  )
}

export interface ProfChatResult {
  response: string
  tools_called: number
  processing_time_ms: number
}

export const sendProfessorChat = async (
  message: string,
  history: ProfChatTurn[],
): Promise<ProfChatResult> => {
  const { data } = await client.post<ProfChatResult>(
    '/api/professors/me/chat',
    { message, history },
  )
  return data
}
