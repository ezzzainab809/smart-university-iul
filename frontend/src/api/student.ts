import client from './client'
import { USE_MOCK } from '@/lib/config'
import {
  mockStudentProfile, mockGPA, mockCourses, mockSchedule,
  mockDegreeProgress, mockExams, mockFinancial, mockAnnouncements,
} from '@/data/mock-data'
import type { StudentProfile, GPA, StudentCourse, ScheduleEntry, DegreeProgress, Exam, Financial, Announcement, Transcript, TranscriptCourse } from '@/types'

const GRADE_POINTS: Record<string, number> = {
  'A+': 4.0, 'A': 4.0, 'A-': 3.7,
  'B+': 3.3, 'B': 3.0, 'B-': 2.7,
  'C+': 2.3, 'C': 2.0, 'C-': 1.7,
  'D+': 1.3, 'D': 1.0, 'D-': 0.7,
  'F': 0.0,
}

// Synthetic partial/final scores per stored letter — same numbers as the
// SQL backfill so the mock UI mirrors the real DB after running it.
const FAKE_COMPONENTS: Record<string, { partial: number; final: number }> = {
  'A+': { partial: 39.00, final: 58.50 },
  'A':  { partial: 37.00, final: 55.50 },
  'A-': { partial: 36.50, final: 54.75 },
  'B+': { partial: 35.00, final: 52.50 },
  'B':  { partial: 33.00, final: 49.50 },
  'B-': { partial: 32.50, final: 48.75 },
  'C+': { partial: 31.00, final: 46.50 },
  'C':  { partial: 29.00, final: 43.50 },
  'C-': { partial: 28.50, final: 42.75 },
  'D+': { partial: 27.00, final: 40.50 },
  'D':  { partial: 25.00, final: 37.50 },
  'D-': { partial: 24.50, final: 36.75 },
  'F':  { partial: 20.00, final: 30.00 },
}

function computeLetterFromTotal(total: number): string {
  if (total >= 95) return 'A+'
  if (total >= 90) return 'A'
  if (total >= 85) return 'B+'
  if (total >= 80) return 'B'
  if (total >= 75) return 'C+'
  if (total >= 70) return 'C'
  if (total >= 65) return 'D+'
  if (total >= 60) return 'D'
  return 'F'
}

function buildMockTranscript(): Transcript {
  const completed = mockCourses.filter((c) => c.status === 'completed' && c.grade)
  const buckets = new Map<string, { courses: TranscriptCourse[]; points: number; earned: number; attempted: number }>()
  let cPoints = 0, cEarned = 0, cAttempted = 0

  // Leave one mock course's components null so the "—" empty-state path is
  // exercised in the dev preview. Index 2 (the third completed course) stays unsplit.
  completed.forEach((c, idx) => {
    const credits = c.credits ?? 0
    const components = idx === 2 ? null : FAKE_COMPONENTS[c.grade!] ?? null

    let partial: number | null = null
    let final: number | null = null
    let total: number | null = null
    let letter = c.grade

    if (components) {
      partial = components.partial
      final = components.final
      total = partial + final
      letter = computeLetterFromTotal(total)
    }

    const gp = GRADE_POINTS[letter!] ?? 0
    if (!buckets.has(c.semester)) buckets.set(c.semester, { courses: [], points: 0, earned: 0, attempted: 0 })
    const b = buckets.get(c.semester)!
    b.courses.push({
      id: c.id,
      course_id: c.course_id,
      course_code: c.course_code,
      course_name: c.course_name,
      credits: c.credits,
      semester: c.semester,
      partial_grade: partial,
      final_grade: final,
      total_grade: total,
      grade: letter,
      status: c.status,
    })
    b.points += gp * credits
    b.attempted += credits
    if (letter !== 'F') b.earned += credits
    cPoints += gp * credits
    cAttempted += credits
    if (letter !== 'F') cEarned += credits
  })

  const round2 = (n: number) => Math.round(n * 100) / 100

  return {
    cumulative_gpa: cAttempted > 0 ? round2(cPoints / cAttempted) : 0,
    total_credits_earned: cEarned,
    total_credits_attempted: cAttempted,
    semesters: Array.from(buckets.entries()).map(([sem, b]) => ({
      semester: sem,
      gpa: b.attempted > 0 ? round2(b.points / b.attempted) : 0,
      credits_earned: b.earned,
      credits_attempted: b.attempted,
      courses: b.courses,
    })),
  }
}

const delay = (ms = 500) => new Promise<void>((r) => setTimeout(r, ms))

export const getProfile = async (): Promise<StudentProfile> => {
  if (USE_MOCK) { await delay(); return mockStudentProfile }
  const { data } = await client.get<StudentProfile>('/api/students/me/profile')
  return data
}

export const getGPA = async (): Promise<GPA> => {
  if (USE_MOCK) { await delay(); return mockGPA }
  const { data } = await client.get<GPA>('/api/students/me/gpa')
  return data
}

export const getCourses = async (semester?: string): Promise<StudentCourse[]> => {
  if (USE_MOCK) {
    await delay()
    return semester ? mockCourses.filter((c) => c.semester === semester) : mockCourses
  }
  const params = semester ? { semester } : {}
  const { data } = await client.get<StudentCourse[]>('/api/students/me/courses', { params })
  return data
}

export const getSchedule = async (semester = 'Spring 2026'): Promise<ScheduleEntry[]> => {
  if (USE_MOCK) { await delay(); return mockSchedule }
  const { data } = await client.get<ScheduleEntry[]>('/api/students/me/schedule', { params: { semester } })
  return data
}

export const getDegreeProgress = async (): Promise<DegreeProgress> => {
  if (USE_MOCK) { await delay(); return mockDegreeProgress }
  const { data } = await client.get<DegreeProgress>('/api/students/me/degree-progress')
  return data
}

export const getTranscript = async (): Promise<Transcript> => {
  if (USE_MOCK) { await delay(); return buildMockTranscript() }
  const { data } = await client.get<Transcript>('/api/students/me/transcript')
  return data
}

export const getExams = async (semester?: string): Promise<Exam[]> => {
  if (USE_MOCK) {
    await delay()
    return semester ? mockExams.filter((e) => e.semester === semester) : mockExams
  }
  const params = semester ? { semester } : {}
  const { data } = await client.get<Exam[]>('/api/students/me/exams', { params })
  return data
}

export const getFinancial = async (): Promise<Financial> => {
  if (USE_MOCK) { await delay(); return mockFinancial }
  const { data } = await client.get<Financial>('/api/students/me/financial')
  return data
}

export const getAnnouncements = async (): Promise<Announcement[]> => {
  if (USE_MOCK) { await delay(); return mockAnnouncements.filter((a) => a.is_active) }
  const { data } = await client.get<Announcement[]>('/api/announcements/', { params: { active_only: true } })
  return data
}
