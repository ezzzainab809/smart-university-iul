import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as adminApi from '@/api/admin'
import type {
  CoursePayload, SchedulePayload, AnnouncementPayload, FAQPayload,
  StudentCreatePayload, StudentUpdatePayload,
  ProfessorCreatePayload, ProfessorUpdatePayload,
  PromoteToDeanPayload,
  DeanCreatePayload, DeanUpdatePayload,
} from '@/types'

export const adminKeys = {
  all: ['admin'] as const,
  stats: () => [...adminKeys.all, 'stats'] as const,
  departments: () => [...adminKeys.all, 'departments'] as const,
  courses: () => [...adminKeys.all, 'courses'] as const,
  schedules: () => [...adminKeys.all, 'schedules'] as const,
  announcements: () => [...adminKeys.all, 'announcements'] as const,
  faqs: () => [...adminKeys.all, 'faqs'] as const,
  users: () => [...adminKeys.all, 'users'] as const,
  students: () => [...adminKeys.all, 'students'] as const,
  professors: () => [...adminKeys.all, 'professors'] as const,
  deans: () => [...adminKeys.all, 'deans'] as const,
  faculties: () => [...adminKeys.all, 'faculties'] as const,
  documents: () => [...adminKeys.all, 'documents'] as const,

}

// ─── Queries ────────────────────────────────────────────────────────────────

export function useAdminStats() {
  return useQuery({ queryKey: adminKeys.stats(), queryFn: adminApi.getStats })
}

export function useDepartments() {
  return useQuery({ queryKey: adminKeys.departments(), queryFn: adminApi.getDepartments })
}

export function useAdminCourses() {
  return useQuery({ queryKey: adminKeys.courses(), queryFn: adminApi.getCourses })
}

export function useAdminSchedules() {
  return useQuery({ queryKey: adminKeys.schedules(), queryFn: adminApi.getSchedules })
}

export function useAdminAnnouncements() {
  return useQuery({ queryKey: adminKeys.announcements(), queryFn: adminApi.getAnnouncements })
}

export function useAdminFAQs() {
  return useQuery({ queryKey: adminKeys.faqs(), queryFn: adminApi.getFAQs })
}

export function useAdminUsers() {
  return useQuery({ queryKey: adminKeys.users(), queryFn: adminApi.getUsers })
}

export function useAdminStudents() {
  return useQuery({ queryKey: adminKeys.students(), queryFn: adminApi.getStudents })
}

export function useCreateStudent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: StudentCreatePayload) => adminApi.createStudent(payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.students() }) },
  })
}

export function useUpdateStudent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: StudentUpdatePayload }) => adminApi.updateStudent(id, payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.students() }) },
  })
}

export function useAdminProfessors() {
  return useQuery({ queryKey: adminKeys.professors(), queryFn: adminApi.getProfessors })
}

export function useCreateProfessor() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: ProfessorCreatePayload) => adminApi.createProfessor(payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.professors() }) },
  })
}

export function useUpdateProfessor() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: ProfessorUpdatePayload }) => adminApi.updateProfessor(id, payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.professors() }) },
  })
}

export function useDeleteProfessor() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => adminApi.deleteProfessor(id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.professors() }) },
  })
}

export function usePromoteToDean() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ professorId, payload }: { professorId: number; payload: PromoteToDeanPayload }) =>
      adminApi.promoteToDean(professorId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.professors() })
      void qc.invalidateQueries({ queryKey: adminKeys.deans() })
    },
  })
}

// ─── Deans ──────────────────────────────────────────────────────────────────

export function useFaculties() {
  return useQuery({ queryKey: adminKeys.faculties(), queryFn: adminApi.getFaculties })
}

export function useAdminDeans() {
  return useQuery({ queryKey: adminKeys.deans(), queryFn: adminApi.getDeans })
}

export function useCreateDean() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: DeanCreatePayload) => adminApi.createDean(payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.deans() }) },
  })
}

export function useUpdateDean() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: DeanUpdatePayload }) =>
      adminApi.updateDean(id, payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.deans() }) },
  })
}

export function useDeleteDean() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => adminApi.deleteDean(id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.deans() }) },
  })
}

// ─── Course Mutations ───────────────────────────────────────────────────────

export function useCreateCourse() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: CoursePayload) => adminApi.createCourse(payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.courses() }) },
  })
}

export function useUpdateCourse() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: CoursePayload }) => adminApi.updateCourse(id, payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.courses() }) },
  })
}

export function useDeleteCourse() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => adminApi.deleteCourse(id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.courses() }) },
  })
}

// ─── Schedule Mutations ─────────────────────────────────────────────────────

export function useCreateSchedule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: SchedulePayload) => adminApi.createSchedule(payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.schedules() }) },
  })
}

export function useUpdateSchedule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: SchedulePayload }) => adminApi.updateSchedule(id, payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.schedules() }) },
  })
}

export function useDeleteSchedule() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => adminApi.deleteSchedule(id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.schedules() }) },
  })
}

// ─── Announcement Mutations ─────────────────────────────────────────────────

export function useCreateAnnouncement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: AnnouncementPayload) => adminApi.createAnnouncement(payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.announcements() }) },
  })
}

export function useUpdateAnnouncement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: AnnouncementPayload }) => adminApi.updateAnnouncement(id, payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.announcements() }) },
  })
}

export function useDeleteAnnouncement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => adminApi.deleteAnnouncement(id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.announcements() }) },
  })
}

// ─── FAQ Mutations ──────────────────────────────────────────────────────────

export function useCreateFAQ() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: FAQPayload) => adminApi.createFAQ(payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.faqs() }) },
  })
}

export function useUpdateFAQ() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: FAQPayload }) => adminApi.updateFAQ(id, payload),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.faqs() }) },
  })
}

export function useDeleteFAQ() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => adminApi.deleteFAQ(id),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.faqs() }) },
  })
}


// ─── Documents ──────────────────────────────────────────────────────────────

export function useDocuments() {
  return useQuery({ queryKey: adminKeys.documents(), queryFn: adminApi.listDocuments })
}

export function useIngestFile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ file, ...options }: { file: File } & adminApi.IngestFileOptions) =>
      adminApi.ingestFile(file, options),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.documents() }) },
  })
}


export function useDeleteDocument() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (source: string) => adminApi.deleteDocument(source),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: adminKeys.documents() }) },
  })
}


