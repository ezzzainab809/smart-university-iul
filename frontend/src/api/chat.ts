import client from './client'
import type { ChatResponse, ChatSession, ChatMessage } from '@/types'

export const sendMessage = async (message: string, sessionId?: string | null): Promise<ChatResponse> => {
  const { data } = await client.post<ChatResponse>('/api/chat/', { message, session_id: sessionId })
  return data
}

export const sendPublicMessage = async (message: string, sessionId?: string | null): Promise<ChatResponse> => {
  const { data } = await client.post<ChatResponse>('/api/chat/public', { message, session_id: sessionId })
  return data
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
