import client from './client'
import { postSSE, type SSEEvent } from '@/lib/sse'
import type { ChatResponse, ChatSession, ChatMessage } from '@/types'

export const sendMessage = async (message: string, sessionId?: string | null): Promise<ChatResponse> => {
  const { data } = await client.post<ChatResponse>('/api/chat/', { message, session_id: sessionId })
  return data
}

export const sendPublicMessage = async (message: string, sessionId?: string | null): Promise<ChatResponse> => {
  const { data } = await client.post<ChatResponse>('/api/chat/public', { message, session_id: sessionId })
  return data
}

export interface ChatStreamDone {
  sources?: { document: string; relevance_score: number }[]
  function_calls_executed?: number
  processing_time_ms?: number
}

export interface ChatStreamHandlers {
  onMeta?: (sessionId: string) => void
  onToken: (token: string) => void
  onDone?: (data: ChatStreamDone) => void
}

/** Stream a chat reply token-by-token over SSE. */
export const streamMessage = async (
  message: string,
  sessionId: string | null | undefined,
  handlers: ChatStreamHandlers,
  opts: { isPublic?: boolean; signal?: AbortSignal } = {},
): Promise<void> => {
  const path = opts.isPublic ? '/api/chat/public/stream' : '/api/chat/stream'
  await postSSE(
    path,
    { message, session_id: sessionId ?? null },
    (ev: SSEEvent) => {
      if (ev.type === 'meta') handlers.onMeta?.(ev.session_id)
      else if (ev.type === 'token') handlers.onToken(ev.data)
      else if (ev.type === 'done') handlers.onDone?.(ev.data as ChatStreamDone)
    },
    { auth: !opts.isPublic, signal: opts.signal },
  )
}

export const getSessions = async (): Promise<ChatSession[]> => {
  const { data } = await client.get<ChatSession[]>('/api/chat/sessions')
  return data
}

export const getSession = async (sessionId: string): Promise<ChatMessage[]> => {
  const { data } = await client.get<ChatMessage[]>(`/api/chat/sessions/${sessionId}`)
  return data
}

export const deleteSession = async (sessionId: string): Promise<{ message: string }> => {
  const { data } = await client.delete<{ message: string }>(`/api/chat/sessions/${sessionId}`)
  return data
}
