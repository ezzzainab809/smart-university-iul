import { useQuery } from '@tanstack/react-query'
import * as competencyApi from '@/api/competency'

export const competencyKeys = {
  all: ['competency'] as const,
  me: () => [...competencyKeys.all, 'me'] as const,
}

export function useMyCompetency() {
  return useQuery({
    queryKey: competencyKeys.me(),
    queryFn: competencyApi.getMyCompetency,
  })
}
