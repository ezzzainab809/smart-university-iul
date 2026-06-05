import client from './client'
import type {
  HodProfile, HodDepartmentStats, HodAnalytics,
  HodDepartmentProfessor, HodProfessorDetail,
  HodDepartmentStudent, HodStudentDetail,HodDepartmentCourse, HodCourseDetail,HodDepartmentSchedule,HodDepartmentExam,
} from '@/types'

export const getProfile = async (): Promise<HodProfile> => {
  const { data } = await client.get<HodProfile>('/api/department-heads/me/profile')
  return data
}

export const getDepartmentStats = async (): Promise<HodDepartmentStats> => {
  const { data } = await client.get<HodDepartmentStats>('/api/department-heads/department/statistics')
  return data
}

export const getDepartmentAnalytics = async (): Promise<HodAnalytics> => {
  const { data } = await client.get<HodAnalytics>('/api/department-heads/department/analytics')
  return data
}


export const getDepartmentProfessors = async (): Promise<HodDepartmentProfessor[]> => {
  // Backend returns { professors: [...] }, not the bare array.
  const { data } = await client.get<{ professors: HodDepartmentProfessor[] }>(
    '/api/department-heads/department/professors',
  )
  return data.professors
}

export const getProfessorDetail = async (professorId: number): Promise<HodProfessorDetail> => {
  const { data } = await client.get<HodProfessorDetail>(
    `/api/department-heads/professors/${professorId}/schedule`,
  )
  return data
}
export const getDepartmentStudents = async (): Promise<HodDepartmentStudent[]> => {
  // Backend returns { students: [...] }, not the bare array.
  const { data } = await client.get<{ students: HodDepartmentStudent[] }>(
    '/api/department-heads/department/students',
  )
  return data.students
}

export const getStudentDetail = async (studentId: number): Promise<HodStudentDetail> => {
  const { data } = await client.get<HodStudentDetail>(
    `/api/department-heads/students/${studentId}`,
  )
  return data
}
export const getDepartmentCourses = async (): Promise<HodDepartmentCourse[]> => {
  const { data } = await client.get<{ courses: HodDepartmentCourse[] }>(
    '/api/department-heads/department/courses',
  )
  return data.courses
}

export const getCourseDetail = async (courseId: number): Promise<HodCourseDetail> => {
  const { data } = await client.get<HodCourseDetail>(
    `/api/department-heads/courses/${courseId}`,
  )
  return data
}
export const getDepartmentSchedule = async (): Promise<HodDepartmentSchedule> => {
  const { data } = await client.get<HodDepartmentSchedule>(
    '/api/department-heads/department/schedule',
  )
  return data
}
export const getDepartmentExams = async (): Promise<HodDepartmentExam[]> => {
  const { data } = await client.get<{ exams: HodDepartmentExam[] }>(
    '/api/department-heads/department/exams',
    { params: { when: 'all' } },
  )
  return data.exams
}