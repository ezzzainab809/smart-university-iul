import { useQuery, useMutation, useQueryClient  } from '@tanstack/react-query'
import * as deanApi from '@/api/dean'

export const deanKeys = {
  all: ['dean'] as const,
  profile: () => [...deanKeys.all, 'profile'] as const,
  stats:   () => [...deanKeys.all, 'stats']   as const,
   departments: () => [...deanKeys.all, 'departments'] as const,
}

export function useDeanProfile() {
  return useQuery({ queryKey: deanKeys.profile(), queryFn: deanApi.getProfile })
}

export function useDeanFacultyStats() {
  return useQuery({ queryKey: deanKeys.stats(), queryFn: deanApi.getFacultyStats })
}

export function useDeanDepartments() {
  return useQuery({
    queryKey: deanKeys.departments(),
    queryFn: deanApi.getDepartments,
    staleTime: 60_000,
  })
}

export function useDeanDepartmentSummary(departmentId: number | null | undefined) {
  return useQuery({
    queryKey: [...deanKeys.departments(), departmentId],
    queryFn: () => deanApi.getDepartmentSummary(departmentId as number),
    enabled: departmentId != null && Number.isFinite(departmentId),
    staleTime: 60_000,
  })
}
export function useDeanDepartmentDetail(departmentId: number | null | undefined) {
  return useQuery({
    queryKey: [...deanKeys.departments(), 'detail', departmentId],
    queryFn: () => deanApi.getDepartmentDetail(departmentId as number),
    enabled: departmentId != null && Number.isFinite(departmentId),
    staleTime: 60_000,
  })
}
export function useFacultyDepartmentHeads() {
  return useQuery({
    queryKey: [...deanKeys.all, 'department-heads'],
    queryFn: deanApi.getDepartmentHeads,
    staleTime: 60_000,
  })
}

function useHeadMutation<T extends (...args: any[]) => Promise<unknown>>(fn: T) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (args: Parameters<T>) => fn(...args),
    onSuccess: () => {
      // Invalidate everything Dean-side that could now be stale.
      qc.invalidateQueries({ queryKey: deanKeys.departments() })
      qc.invalidateQueries({ queryKey: [...deanKeys.all, 'department-heads'] })
      qc.invalidateQueries({ queryKey: deanKeys.stats() })
    },
  })
}

export function useReassignHead() { return useHeadMutation(deanApi.reassignHead) }
export function useVacateHead()   { return useHeadMutation(deanApi.vacateHead)   }
export function usePromoteHead()  { return useHeadMutation(deanApi.promoteHead)  }
export function useFacultyProfessors() {
  return useQuery({
    queryKey: [...deanKeys.all, 'professors'],
    queryFn: deanApi.getFacultyProfessors,
    staleTime: 60_000,
  })
}

export function useCreateDepartment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deanApi.createDepartment,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: deanKeys.departments() })
      qc.invalidateQueries({ queryKey: [...deanKeys.all, 'department-heads'] })
      qc.invalidateQueries({ queryKey: [...deanKeys.all, 'professors'] })
      qc.invalidateQueries({ queryKey: deanKeys.stats() })
    },
  })
}

export function useDeleteDepartment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deanApi.deleteDepartment,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: deanKeys.departments() })
      qc.invalidateQueries({ queryKey: [...deanKeys.all, 'department-heads'] })
      qc.invalidateQueries({ queryKey: deanKeys.stats() })
    },
  })
}
export function useFacultySchedule() {
  return useQuery({
    queryKey: [...deanKeys.all, 'schedule'],
    queryFn: deanApi.getFacultySchedule,
    staleTime: 60_000,
  })
}

export function useFacultyExams() {
  return useQuery({
    queryKey: [...deanKeys.all, 'exams'],
    queryFn: deanApi.getFacultyExams,
    staleTime: 60_000,
  })
}
