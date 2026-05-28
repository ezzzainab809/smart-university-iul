import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as attendanceApi from '@/api/attendance'
import type { AttendanceSavePayload } from '@/types'

export const attendanceKeys = {
  all: ['attendance'] as const,
  today: (date?: string) => [...attendanceKeys.all, 'today', date ?? null] as const,
  roster: (sectionId: number, date: string) =>
    [...attendanceKeys.all, 'roster', sectionId, date] as const,
  studentSummary: () => [...attendanceKeys.all, 'student-summary'] as const,
  studentCourse: (courseId: number) =>
    [...attendanceKeys.all, 'student-course', courseId] as const,
}

export function useClassesToday(date?: string) {
  return useQuery({
    queryKey: attendanceKeys.today(date),
    queryFn: () => attendanceApi.getClassesToday(date),
  })
}

export function useSectionRoster(sectionId: number | null, date: string) {
  return useQuery({
    queryKey: attendanceKeys.roster(sectionId ?? -1, date),
    queryFn: () => attendanceApi.getSectionRoster(sectionId as number, date),
    enabled: sectionId != null && !!date,
  })
}

export function useSaveAttendance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ sectionId, payload }: {
      sectionId: number; payload: AttendanceSavePayload
    }) => attendanceApi.saveAttendance(sectionId, payload),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: attendanceKeys.all })
      qc.invalidateQueries({
        queryKey: attendanceKeys.roster(vars.sectionId, vars.payload.session_date),
      })
    },
  })
}

export function useStudentAttendanceSummary() {
  return useQuery({
    queryKey: attendanceKeys.studentSummary(),
    queryFn: attendanceApi.getStudentAttendanceSummary,
  })
}

export function useStudentAttendanceForCourse(courseId: number | null) {
  return useQuery({
    queryKey: attendanceKeys.studentCourse(courseId ?? -1),
    queryFn: () => attendanceApi.getStudentAttendanceForCourse(courseId as number),
    enabled: courseId != null,
  })
}
