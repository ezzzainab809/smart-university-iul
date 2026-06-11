import client from './client'
import type {
  AttendanceRoster, AttendanceSavePayload, AttendanceTodayClass,
  StudentCourseAttendance, StudentCourseAttendanceDetail,
} from '@/types'

// Professor

export const getClassesToday = async (date?: string): Promise<AttendanceTodayClass[]> => {
  const params = date ? { date } : {}
  const { data } = await client.get<AttendanceTodayClass[]>(
    '/api/attendance/professor/classes-today', { params },
  )
  return data
}

export const getSectionRoster = async (
  sectionId: number, date: string,
): Promise<AttendanceRoster> => {
  const { data } = await client.get<AttendanceRoster>(
    `/api/attendance/professor/sections/${sectionId}/roster`,
    { params: { date } },
  )
  return data
}

export const saveAttendance = async (
  sectionId: number, payload: AttendanceSavePayload,
): Promise<{ saved: number; session_date: string }> => {
  const { data } = await client.post(
    `/api/attendance/professor/sections/${sectionId}/save`, payload,
  )
  return data
}

// Student

export const getStudentAttendanceSummary = async (): Promise<StudentCourseAttendance[]> => {
  const { data } = await client.get<StudentCourseAttendance[]>(
    '/api/attendance/student/summary',
  )
  return data
}

export const getStudentAttendanceForCourse = async (
  courseId: number,
): Promise<StudentCourseAttendanceDetail> => {
  const { data } = await client.get<StudentCourseAttendanceDetail>(
    `/api/attendance/student/courses/${courseId}`,
  )
  return data
}
