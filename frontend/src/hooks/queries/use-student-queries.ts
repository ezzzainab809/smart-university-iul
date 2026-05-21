import { useQuery } from '@tanstack/react-query'
import * as studentApi from '@/api/student'

export const studentKeys = {
  all: ['student'] as const,
  profile: () => [...studentKeys.all, 'profile'] as const,
  gpa: () => [...studentKeys.all, 'gpa'] as const,
  courses: (semester?: string) => [...studentKeys.all, 'courses', { semester }] as const,
  schedule: (semester?: string) => [...studentKeys.all, 'schedule', { semester }] as const,
  degreeProgress: () => [...studentKeys.all, 'degree-progress'] as const,
  transcript: () => [...studentKeys.all, 'transcript'] as const,
  exams: (semester?: string) => [...studentKeys.all, 'exams', { semester }] as const,
  financial: () => [...studentKeys.all, 'financial'] as const,
  announcements: () => [...studentKeys.all, 'announcements'] as const,
}

export function useProfile() {
  return useQuery({ queryKey: studentKeys.profile(), queryFn: studentApi.getProfile })
}

export function useGPA() {
  return useQuery({ queryKey: studentKeys.gpa(), queryFn: studentApi.getGPA })
}

export function useCourses(semester?: string) {
  return useQuery({ queryKey: studentKeys.courses(semester), queryFn: () => studentApi.getCourses(semester) })
}

export function useSchedule(semester?: string) {
  return useQuery({ queryKey: studentKeys.schedule(semester), queryFn: () => studentApi.getSchedule(semester) })
}

export function useDegreeProgress() {
  return useQuery({ queryKey: studentKeys.degreeProgress(), queryFn: studentApi.getDegreeProgress })
}

export function useTranscript() {
  return useQuery({ queryKey: studentKeys.transcript(), queryFn: studentApi.getTranscript })
}

export function useExams(semester?: string) {
  return useQuery({ queryKey: studentKeys.exams(semester), queryFn: () => studentApi.getExams(semester) })
}

export function useFinancial() {
  return useQuery({ queryKey: studentKeys.financial(), queryFn: studentApi.getFinancial })
}

export function useAnnouncements() {
  return useQuery({
    queryKey: studentKeys.announcements(),
    queryFn: studentApi.getAnnouncements,
    // Surface new announcements without forcing the student to reload.
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  })
}
