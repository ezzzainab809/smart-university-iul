import client from './client'

// ─── Types (mirror app/services/competency_service.py) ────────────────────────

export interface CompetencyDomain {
  key: string
  label: string
  proficiency: number // 0–1, how well
  exposure: number // 0–1, how much (normalized)
  strength: number // proficiency * exposure
}

export interface CompetencyProfile {
  courses_counted: number
  domains: CompetencyDomain[] // fixed taxonomy order, for the radar
  top_domains: CompetencyDomain[]
  specialization: { key: string; label: string } | null
  careers: string[]
}

export const getMyCompetency = async (): Promise<CompetencyProfile> => {
  const { data } = await client.get<CompetencyProfile>('/api/competency/me')
  return data
}
