import client from './client'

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
