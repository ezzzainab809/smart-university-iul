import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as professorApi from '@/api/professor'
import * as studentApi from '@/api/student'
import * as adminApi from '@/api/admin'
import type {
  AnnouncementPayload, GradeUpdatePayload, SemesterType,
  ProfessorExamCreatePayload, ProfessorExamUpdatePayload, ExamGradeEntry,
} from '@/types'

export const professorKeys = {
  all: ['professor'] as const,
  profile: () => [...professorKeys.all, 'profile'] as const,
  courses: (semester?: SemesterType) => [...professorKeys.all, 'courses', { semester }] as const,
  courseStudents: (courseId: number, semester: SemesterType) =>
    [...professorKeys.all, 'course-students', courseId, { semester }] as const,
  studentAcademic: (studentId: number) => [...professorKeys.all, 'student-academic', studentId] as const,
  schedule: () => [...professorKeys.all, 'schedule'] as const,
  exams: () => [...professorKeys.all, 'exams'] as const,
  examGrades: (examId: number) => [...professorKeys.all, 'exam-grades', examId] as const,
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

export function useProfessorSchedule() {
  return useQuery({ queryKey: professorKeys.schedule(), queryFn: () => professorApi.getSchedule() })
}

// Announcements (shared endpoint — backend scopes by role)
export function useProfessorAnnouncements() {
  return useQuery({
    queryKey: [...professorKeys.all, 'announcements'],
    queryFn: studentApi.getAnnouncements,
    staleTime: 30_000,
  })
}

export function useCreateProfessorAnnouncement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: AnnouncementPayload) => adminApi.createAnnouncement(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [...professorKeys.all, 'announcements'] })
    },
  })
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
export function useProfessorDashboard() {
  return useQuery({
    queryKey: [...professorKeys.all, 'dashboard'],
    queryFn: professorApi.getDashboard,
  })
}

// ─── Exams ──────────────────────────────────────────────────────────────────
export function useProfessorExams() {
  return useQuery({ queryKey: professorKeys.exams(), queryFn: professorApi.getExams })
}

export function useCreateExam() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: ProfessorExamCreatePayload) => professorApi.createExam(payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: professorKeys.exams() }),
  })
}

export function useUpdateExam() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ examId, payload }: { examId: number; payload: ProfessorExamUpdatePayload }) =>
      professorApi.updateExam(examId, payload),
    onSuccess: () => qc.invalidateQueries({ queryKey: professorKeys.exams() }),
  })
}

export function useDeleteExam() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (examId: number) => professorApi.deleteExam(examId),
    onSuccess: () => qc.invalidateQueries({ queryKey: professorKeys.exams() }),
  })
}

export function useExamGradeSheet(examId: number, enabled = true) {
  return useQuery({
    queryKey: professorKeys.examGrades(examId),
    queryFn: () => professorApi.getExamGradeSheet(examId),
    enabled: enabled && Number.isFinite(examId),
  })
}

export function useSaveExamGrades() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ examId, grades }: { examId: number; grades: ExamGradeEntry[] }) =>
      professorApi.saveExamGrades(examId, grades),
    onSuccess: (_data, { examId }) => {
      qc.invalidateQueries({ queryKey: professorKeys.examGrades(examId) })
      qc.invalidateQueries({ queryKey: [...professorKeys.all, 'dashboard'] })
    },
  })
}
