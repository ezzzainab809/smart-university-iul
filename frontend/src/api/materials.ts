import client from './client'
import type { CourseMaterial, UploadMaterialPayload } from '@/types'

export const listProfessorMaterials = async (): Promise<CourseMaterial[]> => {
  const { data } = await client.get<CourseMaterial[]>('/api/professors/me/materials')
  return data
}

export const listStudentMaterials = async (): Promise<CourseMaterial[]> => {
  const { data } = await client.get<CourseMaterial[]>('/api/students/me/materials')
  return data
}

export const uploadMaterial = async (
  payload: UploadMaterialPayload,
): Promise<CourseMaterial> => {
  const fd = new FormData()
  fd.append('file', payload.file)
  fd.append('title', payload.title)
  if (payload.description) fd.append('description', payload.description)
  const { data } = await client.post<CourseMaterial>(
    `/api/professors/me/courses/${payload.courseId}/materials`,
    fd,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  )
  return data
}

export const deleteMaterial = async (materialId: number): Promise<void> => {
  await client.delete(`/api/professors/me/materials/${materialId}`)
}

// Open a material in a new browser tab. We fetch as a blob so axios carries
// the auth header, then create an object URL the new tab can render.
export const openMaterial = async (materialId: number): Promise<void> => {
  const response = await client.get<Blob>(
    `/api/materials/${materialId}/download`,
    { responseType: 'blob' },
  )
  const url = URL.createObjectURL(response.data)
  window.open(url, '_blank')
  // Give the new tab time to load before revoking
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
