import client from './client'
import { USE_MOCK } from '@/lib/config'
import {
  mockProfessorProfile, mockProfessorCourses, mockCourseStudents,
  mockProfessorSchedule, mockStudentAcademic,
} from '@/data/mock-data'
import type {
  ProfessorProfile,ProfessorDashboard, ProfessorCourse, CourseStudent, CourseStudentsResponse,
  ProfessorScheduleResponse,
  StudentAcademicSummary, GradeUpdatePayload, SemesterType,
  ProfessorExam, ProfessorExamCreatePayload, ProfessorExamUpdatePayload,
  ExamGradeSheet, ExamGradeEntry,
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

export const getSchedule = async (): Promise<ProfessorScheduleResponse> => {
  if (USE_MOCK) { await delay(); return { semester: null, schedule: mockProfessorSchedule } }
  const { data } = await client.get<ProfessorScheduleResponse>('/api/professors/me/schedule')
  return data
}

export const getDashboard = async (): Promise<ProfessorDashboard> => {
  const { data } = await client.get<ProfessorDashboard>('/api/professors/me/dashboard')
  return data
}

// ─── Exams ──────────────────────────────────────────────────────────────────
export const getExams = async (): Promise<ProfessorExam[]> => {
  const { data } = await client.get<ProfessorExam[]>('/api/professors/me/exams')
  return data
}

export const createExam = async (payload: ProfessorExamCreatePayload): Promise<ProfessorExam> => {
  const { data } = await client.post<ProfessorExam>('/api/professors/me/exams', payload)
  return data
}

export const updateExam = async (
  examId: number,
  payload: ProfessorExamUpdatePayload,
): Promise<ProfessorExam> => {
  const { data } = await client.put<ProfessorExam>(`/api/professors/me/exams/${examId}`, payload)
  return data
}

export const deleteExam = async (examId: number): Promise<void> => {
  await client.delete(`/api/professors/me/exams/${examId}`)
}

export const getExamGradeSheet = async (examId: number): Promise<ExamGradeSheet> => {
  const { data } = await client.get<ExamGradeSheet>(`/api/professors/me/exams/${examId}/grades`)
  return data
}

export const saveExamGrades = async (
  examId: number,
  grades: ExamGradeEntry[],
): Promise<ExamGradeSheet> => {
  const { data } = await client.put<ExamGradeSheet>(
    `/api/professors/me/exams/${examId}/grades`,
    { grades },
  )
  return data
}
