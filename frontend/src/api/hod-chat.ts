import client from './client'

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
