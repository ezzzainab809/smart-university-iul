import client from './client'
import type {
  AdminCourseSection,
  AdminSemester,
  CartValidationResult,
  CourseSectionPayload,
  CourseSectionUpdatePayload,
  CurrentSemester,
  EligibleCourse,
  OpenSemesterResult,
  RegistrationResult,
  RegistrationSection,
  SectionConflict,
  SectionScheduleEntry,
  SectionWithSchedules,
  SectionWithSchedulesPayload,
  SemesterPayload,
  SemesterUpdatePayload,
} from '@/types'

// ─── Student ────────────────────────────────────────────────────────────────

export const getCurrentSemester = async (): Promise<CurrentSemester> => {
  const { data } = await client.get<CurrentSemester>(
    '/api/students/me/registration/current-semester',
  )
  return data
}

export const getEligibleCourses = async (): Promise<EligibleCourse[]> => {
  const { data } = await client.get<EligibleCourse[]>(
    '/api/students/me/registration/eligible-courses',
  )
  return data
}

export const getSectionsForCourse = async (
  courseId: number,
): Promise<RegistrationSection[]> => {
  const { data } = await client.get<RegistrationSection[]>(
    '/api/students/me/registration/sections',
    { params: { course_id: courseId } },
  )
  return data
}

export const validateCart = async (
  sectionIds: number[],
): Promise<CartValidationResult> => {
  const { data } = await client.post<CartValidationResult>(
    '/api/students/me/registration/validate',
    { section_ids: sectionIds },
  )
  return data
}

export const registerCart = async (
  sectionIds: number[],
): Promise<RegistrationResult> => {
  const { data } = await client.post<RegistrationResult>(
    '/api/students/me/registration',
    { section_ids: sectionIds },
  )
  return data
}

export const dropEnrollment = async (
  enrollmentId: number,
): Promise<{ success: boolean; enrollment_id: number }> => {
  const { data } = await client.delete<{ success: boolean; enrollment_id: number }>(
    `/api/students/me/registration/${enrollmentId}`,
  )
  return data
}

// ─── Admin: semesters ───────────────────────────────────────────────────────

export const listSemesters = async (): Promise<AdminSemester[]> => {
  const { data } = await client.get<AdminSemester[]>('/api/admin/semesters')
  return data
}

export const createSemester = async (
  payload: SemesterPayload,
): Promise<AdminSemester> => {
  const { data } = await client.post<AdminSemester>('/api/admin/semesters', payload)
  return data
}

export const updateSemester = async (
  id: number,
  payload: SemesterUpdatePayload,
): Promise<AdminSemester> => {
  const { data } = await client.put<AdminSemester>(
    `/api/admin/semesters/${id}`,
    payload,
  )
  return data
}

export const deleteSemester = async (id: number): Promise<void> => {
  await client.delete(`/api/admin/semesters/${id}`)
}

export const openSemester = async (id: number): Promise<OpenSemesterResult> => {
  const { data } = await client.post<OpenSemesterResult>(
    `/api/admin/semesters/${id}/open`,
  )
  return data
}

// ─── Admin: course sections ─────────────────────────────────────────────────

export const listCourseSections = async (params?: {
  semester_id?: number
  course_id?: number
}): Promise<AdminCourseSection[]> => {
  const { data } = await client.get<AdminCourseSection[]>(
    '/api/admin/course-sections',
    { params },
  )
  return data
}

export const createCourseSection = async (
  payload: CourseSectionPayload,
): Promise<AdminCourseSection> => {
  const { data } = await client.post<AdminCourseSection>(
    '/api/admin/course-sections',
    payload,
  )
  return data
}

export const updateCourseSection = async (
  id: number,
  payload: CourseSectionUpdatePayload,
): Promise<AdminCourseSection> => {
  const { data } = await client.put<AdminCourseSection>(
    `/api/admin/course-sections/${id}`,
    payload,
  )
  return data
}

export const deleteCourseSection = async (id: number): Promise<void> => {
  await client.delete(`/api/admin/course-sections/${id}`)
}

// ─── Admin: section wizard (Step 6b) ────────────────────────────────────────

export const getSectionWithSchedules = async (
  id: number,
): Promise<SectionWithSchedules> => {
  const { data } = await client.get<SectionWithSchedules>(
    `/api/admin/course-sections/${id}/with-schedules`,
  )
  return data
}

export const updateSectionWithSchedules = async (
  id: number,
  payload: SectionWithSchedulesPayload,
): Promise<SectionWithSchedules> => {
  const { data } = await client.put<SectionWithSchedules>(
    `/api/admin/course-sections/${id}/with-schedules`,
    payload,
  )
  return data
}

export const checkSectionConflicts = async (
  id: number,
  schedules: SectionScheduleEntry[],
): Promise<SectionConflict[]> => {
  const { data } = await client.post<SectionConflict[]>(
    `/api/admin/course-sections/${id}/check-conflicts`,
    { schedules },
  )
  return data
}
