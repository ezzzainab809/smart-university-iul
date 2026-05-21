import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as chatApi from '@/api/chat'

export const chatKeys = {
  all: ['chat'] as const,
  sessions: () => [...chatKeys.all, 'sessions'] as const,
  session: (id: string) => [...chatKeys.all, 'session', id] as const,
}

export function useChatSessions() {
  return useQuery({ queryKey: chatKeys.sessions(), queryFn: chatApi.getSessions })
}

export function useChatSession(sessionId: string | null) {
  return useQuery({
    queryKey: chatKeys.session(sessionId ?? ''),
    queryFn: () => chatApi.getSession(sessionId!),
    enabled: Boolean(sessionId),
  })
}

export function useSendMessage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ message, sessionId }: { message: string; sessionId?: string | null }) =>
      chatApi.sendMessage(message, sessionId),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: chatKeys.sessions() }) },
  })
}

export function useDeleteSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (sessionId: string) => chatApi.deleteSession(sessionId),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: chatKeys.sessions() }) },
  })
}
