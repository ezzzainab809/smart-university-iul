import client from './client'
import { USE_MOCK } from '@/lib/config'
import {
  mockProfessorProfile, mockProfessorCourses, mockCourseStudents,
  mockProfessorSchedule, mockStudentAcademic,
} from '@/data/mock-data'
import type {
  ProfessorProfile, ProfessorCourse, CourseStudent, CourseStudentsResponse,
  ProfessorScheduleEntry, ProfessorScheduleResponse,
  StudentAcademicSummary, GradeUpdatePayload, SemesterType,
} from '@/types'

const delay = (ms = 500) => new Promise<void>((r) => setTimeout(r, ms))

export const getProfile = async (): Promise<ProfessorProfile> => {
  if (USE_MOCK) { await delay(); return mockProfessorProfile }
  const { data } = await client.get<ProfessorProfile>('/api/professors/me/profile')
  return data
}

export const getCourses = async (semester?: SemesterType): Promise<ProfessorCourse[]> => {
  if (USE_MOCK) {
    await delay()
    return semester ? mockProfessorCourses.filter((c) => c.offered_seasons.includes(semester)) : mockProfessorCourses
  }
  const params = semester ? { semester } : {}
  const { data } = await client.get<ProfessorCourse[]>('/api/professors/me/courses', { params })
  return data
}

export const getCourseStudents = async (courseId: number, semester: SemesterType): Promise<CourseStudent[]> => {
  if (USE_MOCK) { await delay(); return mockCourseStudents }
  const { data } = await client.get<CourseStudentsResponse>(
    `/api/professors/me/courses/${courseId}/students`,
    { params: { semester } },
  )
  return data.students
}

export const updateGrade = async (enrollmentId: number, payload: GradeUpdatePayload): Promise<void> => {
  if (USE_MOCK) { await delay(300); return }
  await client.put(`/api/professors/me/grades/${enrollmentId}`, payload)
}

export const getStudentAcademic = async (studentId: number): Promise<StudentAcademicSummary> => {
  if (USE_MOCK) { await delay(); return { ...mockStudentAcademic, student_id: studentId } }
  const { data } = await client.get<StudentAcademicSummary>(`/api/professors/me/students/${studentId}/academic`)
  return data
}

export const getSchedule = async (semester: SemesterType = 'Spring'): Promise<ProfessorScheduleEntry[]> => {
  if (USE_MOCK) { await delay(); return mockProfessorSchedule }
  const { data } = await client.get<ProfessorScheduleResponse>('/api/professors/me/schedule', { params: { semester } })
  return data.schedule
}
