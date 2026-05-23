import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as registrationApi from '@/api/registration'
import type {
  CourseSectionPayload,
  CourseSectionUpdatePayload,
  SectionScheduleEntry,
  SectionWithSchedulesPayload,
  SemesterPayload,
  SemesterUpdatePayload,
} from '@/types'

export const registrationKeys = {
  all: ['registration'] as const,
  currentSemester: () => [...registrationKeys.all, 'current-semester'] as const,
  eligibleCourses: () => [...registrationKeys.all, 'eligible-courses'] as const,
  sectionsForCourse: (courseId: number) =>
    [...registrationKeys.all, 'sections', courseId] as const,
  // Admin
  semesters: () => [...registrationKeys.all, 'admin', 'semesters'] as const,
  courseSections: (filters?: { semester_id?: number; course_id?: number }) =>
    [...registrationKeys.all, 'admin', 'course-sections', filters ?? {}] as const,
  sectionWithSchedules: (sectionId: number) =>
    [...registrationKeys.all, 'admin', 'section-with-schedules', sectionId] as const,
}

// ─── Student ────────────────────────────────────────────────────────────────

export function useCurrentSemester() {
  return useQuery({
    queryKey: registrationKeys.currentSemester(),
    queryFn: registrationApi.getCurrentSemester,
    // The current semester doesn't change minute-to-minute; cache for a while.
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
}

export function useEligibleCourses() {
  return useQuery({
    queryKey: registrationKeys.eligibleCourses(),
    queryFn: registrationApi.getEligibleCourses,
  })
}

export function useValidateCart() {
  return useMutation({
    mutationFn: (sectionIds: number[]) => registrationApi.validateCart(sectionIds),
  })
}

export function useRegisterCart() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (sectionIds: number[]) => registrationApi.registerCart(sectionIds),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: registrationKeys.eligibleCourses() })
      // Also invalidate the student's enrolled courses elsewhere so the schedule
      // / courses pages refresh.
      qc.invalidateQueries({ queryKey: ['student'] })
    },
  })
}

export function useDropEnrollment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (enrollmentId: number) => registrationApi.dropEnrollment(enrollmentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: registrationKeys.eligibleCourses() })
      qc.invalidateQueries({ queryKey: ['student'] })
    },
  })
}

// ─── Admin: semesters ───────────────────────────────────────────────────────

export function useAdminSemesters() {
  return useQuery({
    queryKey: registrationKeys.semesters(),
    queryFn: registrationApi.listSemesters,
  })
}

export function useCreateSemester() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: SemesterPayload) => registrationApi.createSemester(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: registrationKeys.semesters() })
      qc.invalidateQueries({ queryKey: registrationKeys.currentSemester() })
    },
  })
}

export function useUpdateSemester() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: SemesterUpdatePayload }) =>
      registrationApi.updateSemester(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: registrationKeys.semesters() })
      qc.invalidateQueries({ queryKey: registrationKeys.currentSemester() })
    },
  })
}

export function useDeleteSemester() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => registrationApi.deleteSemester(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: registrationKeys.semesters() })
    },
  })
}

export function useOpenSemester() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => registrationApi.openSemester(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: registrationKeys.courseSections() })
      qc.invalidateQueries({ queryKey: registrationKeys.eligibleCourses() })
    },
  })
}

// ─── Admin: course sections ─────────────────────────────────────────────────

export function useAdminCourseSections(filters?: {
  semester_id?: number
  course_id?: number
}) {
  return useQuery({
    queryKey: registrationKeys.courseSections(filters),
    queryFn: () => registrationApi.listCourseSections(filters),
  })
}

export function useCreateCourseSection() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CourseSectionPayload) =>
      registrationApi.createCourseSection(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: registrationKeys.all })
    },
  })
}

export function useUpdateCourseSection() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number
      payload: CourseSectionUpdatePayload
    }) => registrationApi.updateCourseSection(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: registrationKeys.all })
    },
  })
}

export function useDeleteCourseSection() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => registrationApi.deleteCourseSection(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: registrationKeys.all })
    },
  })
}

// ─── Admin: section wizard ──────────────────────────────────────────────────

export function useSectionWithSchedules(sectionId: number | null) {
  return useQuery({
    queryKey: registrationKeys.sectionWithSchedules(sectionId ?? -1),
    queryFn: () => registrationApi.getSectionWithSchedules(sectionId as number),
    enabled: sectionId != null,
  })
}

export function useUpdateSectionWithSchedules() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number
      payload: SectionWithSchedulesPayload
    }) => registrationApi.updateSectionWithSchedules(id, payload),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: registrationKeys.all })
      qc.invalidateQueries({
        queryKey: registrationKeys.sectionWithSchedules(vars.id),
      })
    },
  })
}

export function useCheckSectionConflicts() {
  return useMutation({
    mutationFn: ({
      id,
      schedules,
    }: {
      id: number
      schedules: SectionScheduleEntry[]
    }) => registrationApi.checkSectionConflicts(id, schedules),
  })
}
