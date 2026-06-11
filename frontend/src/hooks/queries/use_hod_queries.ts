import { useQuery } from '@tanstack/react-query'
import * as hodApi from '@/api/hod'
import * as studentApi from '@/api/student'

export const hodKeys = {
  all: ['hod'] as const,
  profile: () => [...hodKeys.all, 'profile'] as const,
  stats: () => [...hodKeys.all, 'stats'] as const,
  analytics: () => [...hodKeys.all, 'analytics'] as const,
  professors: () => [...hodKeys.all, 'professors'] as const,
  students: () => [...hodKeys.all, 'students'] as const,
  exams: () => [...hodKeys.all, 'exams'] as const,
}

export function useHodProfile() {
  return useQuery({ queryKey: hodKeys.profile(), queryFn: hodApi.getProfile })
}

export function useHodDepartmentStats() {
  return useQuery({ queryKey: hodKeys.stats(), queryFn: hodApi.getDepartmentStats })
}

export function useHodAnalytics() {
  return useQuery({ queryKey: hodKeys.analytics(), queryFn: hodApi.getDepartmentAnalytics })
}

// Announcements visible to the HoD (filtered server-side by their active_role
// + department scope). We reuse the role-agnostic /api/announcements endpoint.
export function useHodAnnouncements() {
  return useQuery({
    queryKey: [...hodKeys.all, 'announcements'],
    queryFn: studentApi.getAnnouncements,
    staleTime: 30_000,
  })
}
// Department professors — for the Faculty directory page.
export function useDepartmentProfessors() {
  return useQuery({
    queryKey: [...hodKeys.all, 'professors'],
    queryFn: hodApi.getDepartmentProfessors,
    staleTime: 60_000,
  })
}

// Single-professor detail (profile + schedule + sections + stats).
export function useProfessorDetail(professorId: number | null | undefined) {
  return useQuery({
    queryKey: [...hodKeys.all, 'professor', professorId],
    queryFn: () => hodApi.getProfessorDetail(professorId as number),
    enabled: professorId != null && Number.isFinite(professorId),
    staleTime: 60_000,
  })
}
export function useDepartmentStudents() {
  return useQuery({
    queryKey: [...hodKeys.all, 'students'],
    queryFn: hodApi.getDepartmentStudents,
    staleTime: 60_000,
  })
}

// Single-student detail (profile + transcript + at-risk reasons).
export function useStudentDetail(studentId: number | null | undefined) {
  return useQuery({
    queryKey: [...hodKeys.all, 'student', studentId],
    queryFn: () => hodApi.getStudentDetail(studentId as number),
    enabled: studentId != null && Number.isFinite(studentId),
    staleTime: 60_000,
  })
}
export function useDepartmentCourses() {
  return useQuery({
    queryKey: [...hodKeys.all, 'courses'],
    queryFn: hodApi.getDepartmentCourses,
    staleTime: 60_000,
  })
}

export function useCourseDetail(courseId: number | null | undefined) {
  return useQuery({
    queryKey: [...hodKeys.all, 'course', courseId],
    queryFn: () => hodApi.getCourseDetail(courseId as number),
    enabled: courseId != null && Number.isFinite(courseId),
    staleTime: 60_000,
  })
}
export function useDepartmentSchedule() {
  return useQuery({
    queryKey: [...hodKeys.all, 'schedule'],
    queryFn: hodApi.getDepartmentSchedule,
    staleTime: 60_000,
  })
}

export function useDepartmentExams() {
  return useQuery({
    queryKey: [...hodKeys.all, 'exams'],
    queryFn: hodApi.getDepartmentExams,
    staleTime: 60_000,
  })
}


