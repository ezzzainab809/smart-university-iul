import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as professorApi from '@/api/professor'
import type { GradeUpdatePayload, SemesterType } from '@/types'

export const professorKeys = {
  all: ['professor'] as const,
  profile: () => [...professorKeys.all, 'profile'] as const,
  courses: (semester?: SemesterType) => [...professorKeys.all, 'courses', { semester }] as const,
  courseStudents: (courseId: number, semester: SemesterType) =>
    [...professorKeys.all, 'course-students', courseId, { semester }] as const,
  studentAcademic: (studentId: number) => [...professorKeys.all, 'student-academic', studentId] as const,
  schedule: (semester?: SemesterType) => [...professorKeys.all, 'schedule', { semester }] as const,
}

export function useProfessorProfile() {
  return useQuery({ queryKey: professorKeys.profile(), queryFn: professorApi.getProfile })
}

export function useProfessorCourses(semester?: SemesterType) {
  return useQuery({ queryKey: professorKeys.courses(semester), queryFn: () => professorApi.getCourses(semester) })
}

export function useCourseStudents(courseId: number, semester: SemesterType, enabled = true) {
  return useQuery({
    queryKey: professorKeys.courseStudents(courseId, semester),
    queryFn: () => professorApi.getCourseStudents(courseId, semester),
    enabled: enabled && Number.isFinite(courseId),
  })
}

export function useStudentAcademic(studentId: number, enabled = true) {
  return useQuery({
    queryKey: professorKeys.studentAcademic(studentId),
    queryFn: () => professorApi.getStudentAcademic(studentId),
    enabled: enabled && Number.isFinite(studentId),
  })
}

export function useProfessorSchedule(semester?: SemesterType) {
  return useQuery({ queryKey: professorKeys.schedule(semester), queryFn: () => professorApi.getSchedule(semester) })
}

export function useUpdateGrade() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ enrollmentId, payload }: { enrollmentId: number; payload: GradeUpdatePayload }) =>
      professorApi.updateGrade(enrollmentId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...professorKeys.all, 'course-students'] })
    },
  })
}
