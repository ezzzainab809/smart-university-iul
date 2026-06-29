import client from './client'

// ─── Types (mirror app/services/curriculum_graph_service.py responses) ────────

export interface CourseRecommendation {
  code: string
  name: string
  credits: number
  /** 0–1 combined score. */
  score: number
  factors: {
    degree_requirement: number
    structural_leverage: number
  }
  why: string
}

export interface PlanCourse {
  code: string
  name: string
  credits: number
}

export interface PlanTerm {
  term: number
  courses: PlanCourse[]
  credits: number
}

export interface GraduationPlan {
  semesters_remaining: number
  plan: PlanTerm[]
  /** Non-empty only if some courses can't be scheduled (missing prereqs). */
  blocked_courses: { code: string; name: string }[]
}

// ─── Student-facing curriculum-graph reads ────────────────────────────────────

export const getCourseRecommendations = async (
  topN = 5,
): Promise<CourseRecommendation[]> => {
  const { data } = await client.get<CourseRecommendation[]>(
    '/api/curriculum/recommendations',
    { params: { top_n: topN } },
  )
  return data
}

export const getGraduationPlan = async (): Promise<GraduationPlan> => {
  const { data } = await client.get<GraduationPlan>(
    '/api/curriculum/graduation-plan',
  )
  return data
}
