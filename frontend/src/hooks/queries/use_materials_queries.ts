import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as materialsApi from '@/api/materials'
import type { UploadMaterialPayload } from '@/types'

export const materialKeys = {
  all: ['materials'] as const,
  professorList: () => [...materialKeys.all, 'professor'] as const,
  studentList: () => [...materialKeys.all, 'student'] as const,
}

export function useProfessorMaterials() {
  return useQuery({
    queryKey: materialKeys.professorList(),
    queryFn: materialsApi.listProfessorMaterials,
  })
}

export function useStudentMaterials() {
  return useQuery({
    queryKey: materialKeys.studentList(),
    queryFn: materialsApi.listStudentMaterials,
  })
}

export function useUploadMaterial() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: UploadMaterialPayload) => materialsApi.uploadMaterial(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: materialKeys.professorList() })
    },
  })
}

export function useDeleteMaterial() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (materialId: number) => materialsApi.deleteMaterial(materialId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: materialKeys.professorList() })
    },
  })
}
