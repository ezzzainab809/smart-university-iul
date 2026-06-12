import client from './client'
import { postSSE, type SSEEvent } from '@/lib/sse'

export interface HodChatTurn {
  role: 'user' | 'assistant'
  content: string
}

interface ChatResponse {
  response: string
  tools_called: number
  processing_time_ms: number
}

export const sendHodChat = async (
  message: string,
  history: HodChatTurn[],
): Promise<ChatResponse> => {
  const { data } = await client.post<ChatResponse>(
    '/api/department-heads/me/chat',
    { message, history },
  )
  return data
}

export interface RoleChatStreamHandlers {
  onToken: (token: string) => void
  onDone?: (data: { tools_called?: number; processing_time_ms?: number }) => void
}

/** Stream a department-head assistant reply token-by-token over SSE. */
export const streamHodChat = async (
  message: string,
  history: HodChatTurn[],
  handlers: RoleChatStreamHandlers,
  signal?: AbortSignal,
): Promise<void> => {
  await postSSE(
    '/api/department-heads/me/chat/stream',
    { message, history },
    (ev: SSEEvent) => {
      if (ev.type === 'token') handlers.onToken(ev.data)
      else if (ev.type === 'done') handlers.onDone?.(ev.data as { tools_called?: number; processing_time_ms?: number })
    },
    { signal },
  )
}
