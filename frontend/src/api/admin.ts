import client from './client'
import { USE_MOCK } from '@/lib/config'
import {
  mockAllCourses, mockAllSchedules, mockAnnouncements,
  mockFAQs, mockAdminStats, mockDepartments,
} from '@/data/mock-data'
import type {
  AdminCourse, AdminSchedule, Announcement, FAQ, Department,
  AdminStats, User, CoursePayload, SchedulePayload,
  AnnouncementPayload, FAQPayload, IngestResult,
  AdminStudent, StudentCreatePayload, StudentUpdatePayload,
  AdminProfessor, ProfessorCreatePayload, ProfessorUpdatePayload,
  AdminDean, PromoteToDeanPayload,
  AdminFaculty, DeanCreatePayload, DeanUpdatePayload,
} from '@/types'

const delay = (ms = 400) => new Promise<void>((r) => setTimeout(r, ms))

// ─── Stats ──────────────────────────────────────────────────────────────────
export const getStats = async (): Promise<AdminStats> => {
  if (USE_MOCK) { await delay(); return mockAdminStats }
  const { data } = await client.get<AdminStats>('/api/admin/stats')
  return data
}

// ─── Departments ────────────────────────────────────────────────────────────
export const getDepartments = async (): Promise<Department[]> => {
  if (USE_MOCK) { await delay(); return mockDepartments }
  const { data } = await client.get<Department[]>('/api/departments/')
  return data
}

// ─── Courses ────────────────────────────────────────────────────────────────
export const getCourses = async (): Promise<AdminCourse[]> => {
  if (USE_MOCK) { await delay(); return mockAllCourses }
  const { data } = await client.get<AdminCourse[]>('/api/courses/')
  return data
}

export const createCourse = async (payload: CoursePayload): Promise<AdminCourse> => {
  if (USE_MOCK) { await delay(); return { id: Date.now(), ...payload, description: payload.description ?? null, semester_offered: payload.semester_offered ?? null, is_active: true, prerequisites: [], department_name: 'CCE' } }
  const { data } = await client.post<AdminCourse>('/api/courses/', payload)
  return data
}

export const updateCourse = async (id: number, payload: CoursePayload): Promise<AdminCourse> => {
  if (USE_MOCK) { await delay(); return { id, ...payload, description: payload.description ?? null, semester_offered: payload.semester_offered ?? null, is_active: true, prerequisites: [], department_name: 'CCE' } }
  const { data } = await client.put<AdminCourse>(`/api/courses/${id}`, payload)
  return data
}

export const deleteCourse = async (id: number): Promise<{ message: string }> => {
  if (USE_MOCK) { await delay(); return { message: 'Course deleted' } }
  const { data } = await client.delete<{ message: string }>(`/api/courses/${id}`)
  return data
}

// ─── Schedules ──────────────────────────────────────────────────────────────
export const getSchedules = async (): Promise<AdminSchedule[]> => {
  if (USE_MOCK) { await delay(); return mockAllSchedules }
  const { data } = await client.get<AdminSchedule[]>('/api/schedules/')
  return data
}

export const createSchedule = async (payload: SchedulePayload): Promise<AdminSchedule> => {
  if (USE_MOCK) { await delay(); return { id: Date.now(), course_code: '', course_name: '', ...payload, instructor_name: payload.instructor_name ?? null, room: payload.room ?? null, building: payload.building ?? null } }
  const { data } = await client.post<AdminSchedule>('/api/schedules/', payload)
  return data
}

export const updateSchedule = async (id: number, payload: SchedulePayload): Promise<AdminSchedule> => {
  if (USE_MOCK) { await delay(); return { id, course_code: '', course_name: '', ...payload, instructor_name: payload.instructor_name ?? null, room: payload.room ?? null, building: payload.building ?? null } }
  const { data } = await client.put<AdminSchedule>(`/api/schedules/${id}`, payload)
  return data
}

export const deleteSchedule = async (id: number): Promise<{ message: string }> => {
  if (USE_MOCK) { await delay(); return { message: 'Schedule deleted' } }
  const { data } = await client.delete<{ message: string }>(`/api/schedules/${id}`)
  return data
}

// ─── Announcements ──────────────────────────────────────────────────────────
export const getAnnouncements = async (): Promise<Announcement[]> => {
  if (USE_MOCK) { await delay(); return mockAnnouncements }
  const { data } = await client.get<Announcement[]>('/api/announcements/', { params: { active_only: false } })
  return data
}

export const createAnnouncement = async (payload: AnnouncementPayload): Promise<Announcement> => {
  if (USE_MOCK) { await delay(); return { id: Date.now(), ...payload, is_active: true, created_at: new Date().toISOString(), expires_at: payload.expires_at, created_by_user_id: null } }
  const { data } = await client.post<Announcement>('/api/announcements/', payload)
  return data
}

export const updateAnnouncement = async (id: number, payload: AnnouncementPayload): Promise<Announcement> => {
  if (USE_MOCK) { await delay(); return { id, ...payload, is_active: payload.is_active ?? true, created_at: new Date().toISOString(), expires_at: payload.expires_at, created_by_user_id: null } }
  const { data } = await client.put<Announcement>(`/api/announcements/${id}`, payload)
  return data
}

export const deleteAnnouncement = async (id: number): Promise<{ message: string }> => {
  if (USE_MOCK) { await delay(); return { message: 'Announcement deleted' } }
  const { data } = await client.delete<{ message: string }>(`/api/announcements/${id}`)
  return data
}

// ─── FAQs ───────────────────────────────────────────────────────────────────
export const getFAQs = async (): Promise<FAQ[]> => {
  if (USE_MOCK) { await delay(); return mockFAQs }
  const { data } = await client.get<FAQ[]>('/api/faqs/')
  return data
}

export const createFAQ = async (payload: FAQPayload): Promise<FAQ> => {
  if (USE_MOCK) { await delay(); return { id: Date.now(), ...payload, is_active: true } }
  const { data } = await client.post<FAQ>('/api/faqs/', payload)
  return data
}

export const updateFAQ = async (id: number, payload: FAQPayload): Promise<FAQ> => {
  if (USE_MOCK) { await delay(); return { id, ...payload, is_active: true } }
  const { data } = await client.put<FAQ>(`/api/faqs/${id}`, payload)
  return data
}

export const deleteFAQ = async (id: number): Promise<{ message: string }> => {
  if (USE_MOCK) { await delay(); return { message: 'FAQ deleted' } }
  const { data } = await client.delete<{ message: string }>(`/api/faqs/${id}`)
  return data
}

// ─── RAG Document Ingestion ─────────────────────────────────────────────────
export interface IngestFileOptions {
  source?: string
  target_roles?: string[]   // e.g. ['student', 'professor'] — empty/omitted = everyone
  faculty_id?: number | null
  department_id?: number | null
  target_year?: number | null
}

export const ingestFile = async (file: File, options: IngestFileOptions = {}): Promise<IngestResult> => {
  if (USE_MOCK) {
    await delay(1200)
    return { chunks_created: Math.floor(Math.random() * 20) + 5, source: options.source ?? file.name }
  }
  const form = new FormData()
  form.append('file', file)
  if (options.source) form.append('source', options.source)
  if (options.target_roles && options.target_roles.length) {
    form.append('target_roles', options.target_roles.join(','))
  }
  if (options.faculty_id != null) form.append('faculty_id', String(options.faculty_id))
  if (options.department_id != null) form.append('department_id', String(options.department_id))
  if (options.target_year != null) form.append('target_year', String(options.target_year))

  const { data } = await client.post<IngestResult>('/api/rag/ingest/file', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return data
}


export const deleteDocument = async (source: string): Promise<{ message: string }> => {
  if (USE_MOCK) { await delay(); return { message: `Deleted chunks from '${source}'` } }
  const { data } = await client.delete<{ message: string }>(`/api/rag/documents/${encodeURIComponent(source)}`)
  return data
}
export interface DocumentInfo {
  source: string
  chunks: number
  uploaded_at: string
}

export const listDocuments = async (): Promise<DocumentInfo[]> => {
  if (USE_MOCK) {
    await delay()
    return []
  }
  const { data } = await client.get<DocumentInfo[]>('/api/rag/documents')
  return data
}


// ─── Admin Students ─────────────────────────────────────────────────────────
export const getStudents = async (): Promise<AdminStudent[]> => {
  if (USE_MOCK) { await delay(); return [] }
  const { data } = await client.get<AdminStudent[]>('/api/admin/students')
  return data
}

export const getStudent = async (id: number): Promise<AdminStudent> => {
  const { data } = await client.get<AdminStudent>(`/api/admin/students/${id}`)
  return data
}

export const createStudent = async (payload: StudentCreatePayload): Promise<AdminStudent> => {
  const { data } = await client.post<AdminStudent>('/api/admin/students', payload)
  return data
}

export const updateStudent = async (id: number, payload: StudentUpdatePayload): Promise<AdminStudent> => {
  const { data } = await client.patch<AdminStudent>(`/api/admin/students/${id}`, payload)
  return data
}

// ─── Admin Professors ───────────────────────────────────────────────────────
export const getProfessors = async (): Promise<AdminProfessor[]> => {
  if (USE_MOCK) { await delay(); return [] }
  const { data } = await client.get<AdminProfessor[]>('/api/admin/professors')
  return data
}

export const createProfessor = async (payload: ProfessorCreatePayload): Promise<AdminProfessor> => {
  const { data } = await client.post<AdminProfessor>('/api/admin/professors', payload)
  return data
}

export const updateProfessor = async (id: number, payload: ProfessorUpdatePayload): Promise<AdminProfessor> => {
  const { data } = await client.patch<AdminProfessor>(`/api/admin/professors/${id}`, payload)
  return data
}

export const deleteProfessor = async (id: number): Promise<void> => {
  await client.delete(`/api/admin/professors/${id}`)
}

export const promoteToDean = async (
  professorId: number, payload: PromoteToDeanPayload,
): Promise<AdminDean> => {
  const { data } = await client.post<AdminDean>(
    `/api/admin/professors/${professorId}/promote-to-dean`, payload,
  )
  return data
}

// ─── Admin Users ────────────────────────────────────────────────────────────
export const getUsers = async (): Promise<User[]> => {
  if (USE_MOCK) {
    await delay()
    return [
      { id: 1, email: 'admin@iul.edu.lb', roles: ['admin'], is_active: true, rfid_tag: null },
      { id: 2, email: 'mostafa@iul.edu.lb', roles: ['student'], is_active: true, rfid_tag: 'AB:CD:EF:12' },
    ]
  }
  const { data } = await client.get<User[]>('/api/admin/users')
  return data
}

// ─── Faculties (reference for dean form) ────────────────────────────────────
export const getFaculties = async (): Promise<AdminFaculty[]> => {
  const { data } = await client.get<AdminFaculty[]>('/api/admin/faculties')
  return data
}

// ─── Admin Deans ────────────────────────────────────────────────────────────
export const getDeans = async (): Promise<AdminDean[]> => {
  const { data } = await client.get<AdminDean[]>('/api/admin/deans')
  return data
}

export const createDean = async (payload: DeanCreatePayload): Promise<AdminDean> => {
  const { data } = await client.post<AdminDean>('/api/admin/deans', payload)
  return data
}

export const updateDean = async (
  id: number, payload: DeanUpdatePayload,
): Promise<AdminDean> => {
  const { data } = await client.patch<AdminDean>(`/api/admin/deans/${id}`, payload)
  return data
}

export const deleteDean = async (id: number): Promise<void> => {
  await client.delete(`/api/admin/deans/${id}`)
}
