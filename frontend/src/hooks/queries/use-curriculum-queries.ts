import { useQuery } from '@tanstack/react-query'
import * as curriculumApi from '@/api/curriculum'

export const curriculumKeys = {
  all: ['curriculum'] as const,
  recommendations: (n: number) =>
    [...curriculumKeys.all, 'recommendations', n] as const,
  graduationPlan: () => [...curriculumKeys.all, 'graduation-plan'] as const,
}

export function useCourseRecommendations(topN = 5) {
  return useQuery({
    queryKey: curriculumKeys.recommendations(topN),
    queryFn: () => curriculumApi.getCourseRecommendations(topN),
  })
}

export function useGraduationPlan() {
  return useQuery({
    queryKey: curriculumKeys.graduationPlan(),
    queryFn: curriculumApi.getGraduationPlan,
  })
}
