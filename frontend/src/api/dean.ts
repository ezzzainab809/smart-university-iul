import client from './client'
import type { DeanProfile, DeanFacultyStats ,DeanDepartmentSummary,DeanDepartmentDetail, DeanFacultyDepartmentHead, DeanFacultyProfessor, CreateDepartmentPayload,DeanFacultySchedule, DeanExamEntry,} from '@/types'

export const getProfile = async (): Promise<DeanProfile> => {
  const { data } = await client.get<DeanProfile>('/api/deans/me/profile')
  return data
}

export const getFacultyStats = async (): Promise<DeanFacultyStats> => {
  const { data } = await client.get<DeanFacultyStats>('/api/deans/faculty/statistics')
  return data
}

export const getDepartments = async (): Promise<DeanDepartmentSummary[]> => {
  const { data } = await client.get<{ departments: DeanDepartmentSummary[] }>(
    '/api/deans/faculty/departments',
  )
  return data.departments
}

export const getDepartmentSummary = async (departmentId: number): Promise<DeanDepartmentSummary> => {
  const { data } = await client.get<DeanDepartmentSummary>(`/api/deans/departments/${departmentId}/summary`)
  return data
}
export const getDepartmentDetail = async (departmentId: number): Promise<DeanDepartmentDetail> => {
  const { data } = await client.get<DeanDepartmentDetail>(
    `/api/deans/departments/${departmentId}`,
  )
  return data
}
export const getDepartmentHeads = async (): Promise<DeanFacultyDepartmentHead[]> => {
  const { data } = await client.get<{ department_heads: DeanFacultyDepartmentHead[] }>(
    '/api/deans/faculty/department-heads',
  )
  return data.department_heads
}

export const reassignHead = async (departmentId: number, deptHeadId: number) => {
  const { data } = await client.put(
    `/api/deans/faculty/departments/${departmentId}/head`,
    null,
    { params: { dept_head_id: deptHeadId } },
  )
  return data
}
export const vacateHead = async (departmentId: number) => {
  const { data } = await client.delete(
    `/api/deans/faculty/departments/${departmentId}/head`,
  )
  return data
}

export const promoteHead = async (departmentId: number, professorId: number) => {
  const { data } = await client.post(
    `/api/deans/faculty/departments/${departmentId}/head/promote`,
    null,
    { params: { professor_id: professorId } },
  )
  return data
}
export const getFacultyProfessors = async (): Promise<DeanFacultyProfessor[]> => {
  const { data } = await client.get<{ professors: DeanFacultyProfessor[] }>(
    '/api/deans/faculty/professors',
  )
  return data.professors
}

export const createDepartment = async (payload: CreateDepartmentPayload) => {
  const { data } = await client.post('/api/deans/faculty/departments', payload)
  return data
}

export const deleteDepartment = async (departmentId: number) => {
  const { data } = await client.delete(`/api/deans/faculty/departments/${departmentId}`)
  return data
}
export const getFacultySchedule = async (): Promise<DeanFacultySchedule> => {
  const { data } = await client.get<DeanFacultySchedule>('/api/deans/faculty/schedule')
  return data
}

export const getFacultyExams = async (): Promise<DeanExamEntry[]> => {
  const { data } = await client.get<{ exams: DeanExamEntry[] }>(
    '/api/deans/faculty/exams', { params: { when: 'all' } },
  )
  return data.exams
}