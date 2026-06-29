import client from './client'
import { postSSE, type SSEEvent } from '@/lib/sse'

export interface DeanChatTurn {
  role: 'user' | 'assistant'
  content: string
}

interface ChatResponse {
  response: string
  tools_called: number
  processing_time_ms: number
}

export const sendDeanChat = async (
  message: string,
  history: DeanChatTurn[],
): Promise<ChatResponse> => {
  const { data } = await client.post<ChatResponse>(
    '/api/deans/me/chat',
    { message, history },
  )
  return data
}

export interface RoleChatStreamHandlers {
  onToken: (token: string) => void
  onDone?: (data: { tools_called?: number; processing_time_ms?: number }) => void
}

/** Stream a dean assistant reply token-by-token over SSE. */
export const streamDeanChat = async (
  message: string,
  history: DeanChatTurn[],
  handlers: RoleChatStreamHandlers,
  signal?: AbortSignal,
): Promise<void> => {
  await postSSE(
    '/api/deans/me/chat/stream',
    { message, history },
    (ev: SSEEvent) => {
      if (ev.type === 'token') handlers.onToken(ev.data)
      else if (ev.type === 'done') handlers.onDone?.(ev.data as { tools_called?: number; processing_time_ms?: number })
    },
    { signal },
  )
}
