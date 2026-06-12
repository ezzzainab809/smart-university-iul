import client from './client'
import { postSSE, type SSEEvent } from '@/lib/sse'

export interface AdminChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface AdminChatResponse {
  response: string
  tools_called: number
  processing_time_ms: number
}

export const sendAdminChat = async (
  message: string,
  history: AdminChatMessage[],
): Promise<AdminChatResponse> => {
  const { data } = await client.post<AdminChatResponse>('/api/admin/chat', {
    message,
    history,
  })
  return data
}

export interface AdminChatStreamHandlers {
  onToken: (token: string) => void
  onDone?: (data: { tools_called?: number; processing_time_ms?: number }) => void
}

/** Stream an admin chat reply token-by-token over SSE. */
export const streamAdminChat = async (
  message: string,
  history: AdminChatMessage[],
  handlers: AdminChatStreamHandlers,
  signal?: AbortSignal,
): Promise<void> => {
  await postSSE(
    '/api/admin/chat/stream',
    { message, history },
    (ev: SSEEvent) => {
      if (ev.type === 'token') handlers.onToken(ev.data)
      else if (ev.type === 'done') handlers.onDone?.(ev.data as { tools_called?: number; processing_time_ms?: number })
    },
  )
}

export interface AdminVoiceResponse {
  transcription: string   // what the admin said (from the audio)
  responseText: string    // what the AI replied (text form)
  audioUrl: string        // blob URL for the mp3 reply (play with <audio>)
}

export const sendAdminVoice = async (
  audioBlob: Blob,
  history: AdminChatMessage[],
): Promise<AdminVoiceResponse> => {
  const form = new FormData()
  form.append('audio', audioBlob, 'admin-voice.webm')
  form.append('history', JSON.stringify(history))

  const res = await client.post('/api/admin/chat/voice', form, {
    responseType: 'blob',
  })

  const transcription = decodeURIComponent(res.headers['x-transcription'] ?? '')
  const responseText = decodeURIComponent(res.headers['x-response-text'] ?? '')
  const audioUrl = URL.createObjectURL(res.data as Blob)

  return { transcription, responseText, audioUrl }
}

