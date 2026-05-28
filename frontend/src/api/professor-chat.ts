import client from './client'

export interface ProfChatTurn {
  role: 'user' | 'assistant'
  content: string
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
