// ─── Auth ────────────────────────────────────────────────────────────────────
export type UserRole = 'student' | 'admin' | 'professor' | 'department_head' | 'dean'

export interface TokenResponse {
  access_token: string
  token_type: string
  role: UserRole
  roles: UserRole[]
}

export interface RoleSelectionResponse {
  needs_role_selection: true
  user_id: number
  available_roles: UserRole[]
}

export type LoginResponse = TokenResponse | RoleSelectionResponse

export function needsRoleSelection(r: LoginResponse): r is RoleSelectionResponse {
  return (r as RoleSelectionResponse).needs_role_selection === true
}

export interface User {
  id: number
  email: string
  roles: UserRole[]
  is_active: boolean
  is_admin?: boolean
  rfid_tag: string | null
  created_at?: string | null
}

// ─── Student ─────────────────────────────────────────────────────────────────
export interface StudentProfile {
  id: number
  user_id: number
  student_number: string
  first_name: string
  last_name: string
  department_id: number | null
  department_name: string | null
  degree_plan_id: number | null
  enrollment_year: number
}

export interface GPA {
  gpa: number
  total_credits_earned: number
  total_credits_attempted: number
}

export interface StudentCourse {
  id: number
  course_id: number
  course_code: string | null
  course_name: string | null
  credits: number | null
  semester: string
  grade: string | null
  status: string
}

export interface TranscriptCourse {
  id: number
  course_id: number
  course_code: string | null
  course_name: string | null
  credits: number | null
  semester: string
  partial_grade: number | null
  attendance_grade: number | null
  final_grade: number | null
  total_grade: number | null
  grade: string | null
  status: string
  in_progress?: boolean
}

export interface SemesterTranscript {
  semester: string
  gpa: number
  credits_earned: number
  credits_attempted: number
  courses: TranscriptCourse[]
}

export interface Transcript {
  cumulative_gpa: number
  total_credits_earned: number
  total_credits_attempted: number
  semesters: SemesterTranscript[]
}

export interface ScheduleEntry {
  id: number
  course_code: string | null
  course_name: string | null
  instructor: string | null
  day: string
  start_time: string
  end_time: string
  room: string | null
  building: string | null
}

export interface RemainingCourse {
  course_id: number
  course_code: string
  course_name: string
  credits: number
  is_elective: boolean
}

export interface DegreeProgress {
  degree_plan_name: string
  total_credits_required: number
  credits_completed: number
  credits_in_progress: number
  completion_percentage: number
  in_progress_courses: RemainingCourse[]
  remaining_courses: RemainingCourse[]
}

export interface Exam {
  id: number
  course_id: number
  course_code: string | null
  course_name: string | null
  semester: string
  exam_type: string
  exam_date: string
  start_time: string
  end_time: string
  location: string | null
}

// ─── Professor exam management ──────────────────────────────────────────────
export type ExamType = 'midterm' | 'final' | 'quiz' | 'practical'

export interface ProfessorExam {
  id: number
  section_id: number | null
  course_id: number | null
  course_code: string | null
  course_name: string | null
  exam_type: ExamType
  exam_date: string
  start_time: string
  end_time: string
  location: string | null
  grade_component: 'partial_grade' | 'final_grade' | null
  max_score: number | null
  enrolled_count: number | null
  graded_count: number | null
  average_score: number | null
}

export interface ProfessorExamCreatePayload {
  course_id: number
  exam_type: ExamType
  exam_date: string
  start_time: string
  end_time: string
  location: string | null
}

export type ProfessorExamUpdatePayload = Partial<
  Omit<ProfessorExamCreatePayload, 'course_id'>
>

export interface ExamGradeStudent {
  enrollment_id: number
  student_id: number
  student_number: string
  first_name: string
  last_name: string
  score: number | null
}

export interface ExamGradeSheet {
  exam_id: number
  course_code: string | null
  course_name: string | null
  exam_type: ExamType
  grade_component: 'partial_grade' | 'final_grade' | null
  max_score: number | null
  students: ExamGradeStudent[]
}

export interface ExamGradeEntry {
  enrollment_id: number
  score: number | null
}

export interface FinancialRecord {
  id: number
  student_id: number
  semester: string
  total_amount: number
  paid_amount: number
  due_date: string | null
  status: string
  payment_date: string | null
}

export interface Financial {
  total_due: number
  total_paid: number
  balance: number
  records: FinancialRecord[]
}

// ─── Professor ───────────────────────────────────────────────────────────────
export type SemesterType = 'Fall' | 'Spring' | 'Summer' | 'Winter'
export type ProfessorTitle = 'Professor' | 'Associate Professor' | 'Assistant Professor' | 'Lecturer' | 'Adjunct Professor'
export type Grade = 'A+' | 'A' | 'A-' | 'B+' | 'B' | 'B-' | 'C+' | 'C' | 'C-' | 'D+' | 'D' | 'D-' | 'F' | 'I' | 'W'
export type EnrollmentStatus = 'enrolled' | 'completed' | 'withdrawn' | 'failed' | 'in_progress'
export type DayOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday'

export interface ProfessorDepartment {
  id: number
  name: string
  code: string
}

export interface ProfessorProfile {
  id: number
  employee_id: string
  first_name: string
  last_name: string
  title: ProfessorTitle
  specialization: string | null
  office_location: string | null
  department: ProfessorDepartment
  email: string
}

export interface ProfessorCourse {
  id: number
  code: string
  name: string
  description: string | null
  credits: number
  offered_seasons: SemesterType[]
  is_active: boolean
}

export interface CourseStudent {
  enrollment_id: number
  student_id: number
  student_number: string
  first_name: string
  last_name: string
  email: string
  grade: Grade | null
  status: EnrollmentStatus
}

export interface CourseStudentsResponse {
  students: CourseStudent[]
}

export interface ProfessorScheduleEntry {
  course_code: string
  course_name: string
  day_of_week: DayOfWeek
  start_time: string
  end_time: string
  room: string | null
  building: string | null
}

export interface ProfessorScheduleResponse {
  // The current semester's full name (e.g. "Fall 2027"), not just the season.
  semester: string | null
  schedule: ProfessorScheduleEntry[]
}

export interface CompletedCourse {
  course_code: string
  course_name: string
  grade: Grade | null
  credits: number
  semester: SemesterType
}

export interface StudentAcademicSummary {
  student_id: number
  student_number: string
  first_name: string
  last_name: string
  gpa: number
  total_credits_earned: number
  total_credits_attempted: number
  completed_courses: CompletedCourse[]
}

export interface GradeUpdatePayload {
  grade: Grade
}

// ─── Admin ───────────────────────────────────────────────────────────────────
export interface Prerequisite {
  id: number
  course_id: number
  prerequisite_course_id: number
  prerequisite_code: string | null
  prerequisite_name: string | null
}

export interface AdminCourse {
  id: number
  code: string
  name: string
  description: string | null
  credits: number
  department_id: number
  department_name: string | null
  offered_seasons: string[]
  is_active: boolean
  prerequisites: Prerequisite[]
}

export interface AdminSchedule {
  id: number
  course_id: number
  course_code: string | null
  course_name: string | null
  semester: string
  instructor_name: string | null
  day_of_week: string
  start_time: string
  end_time: string
  room: string | null
  building: string | null
}

export type AnnouncementPriority = 'low' | 'normal' | 'high'

export type AnnouncementRole =
  | 'student'
  | 'professor'
  | 'department_head'
  | 'dean'
  | 'admin'

export interface Announcement {
  id: number
  title: string
  content: string
  priority: AnnouncementPriority
  is_active: boolean
  created_at: string
  expires_at: string | null

  target_roles: AnnouncementRole[]
  faculty_id: number | null
  department_id: number | null
  course_id: number | null
  target_year: number | null
  created_by_user_id: number | null
}

export interface FAQ {
  id: number
  question: string
  answer: string
  category: string
  is_active: boolean
}

export interface Department {
  id: number
  name: string
  code: string
  description: string | null
  head_of_department: string | null
  building: string | null
  contact_email: string | null
  contact_phone: string | null
  faculty_id: number | null
}

export interface AdminStats {
  total_students: number
  total_courses: number
  total_departments: number
  total_conversations: number
  active_announcements: number
}

export type AcademicStatus = 'active' | 'on_leave' | 'suspended' | 'graduated' | 'withdrawn'
export type Gender = 'male' | 'female'

export interface AdminStudent {
  id: number
  user_id: number
  student_number: string
  first_name: string
  last_name: string
  department_id: number | null
  department_name: string | null
  degree_plan_id: number | null
  enrollment_year: number
  academic_status: AcademicStatus | null
  phone_number: string | null
  date_of_birth: string | null
  expected_graduation_year: number | null
  gender: Gender | null
}

export interface StudentCreatePayload {
  email: string
  password: string
  first_name: string
  last_name: string
  student_number?: string | null
  enrollment_year: number
  department_id?: number | null
  degree_plan_id?: number | null
  rfid_tag?: string | null
  academic_status?: AcademicStatus
  phone_number?: string | null
  date_of_birth?: string | null
  expected_graduation_year?: number | null
  gender?: Gender | null
}

export interface AdminProfessor {
  id: number
  user_id: number
  employee_id: string
  first_name: string
  last_name: string
  department_id: number | null
  department_name: string | null
  title: string
  specialization: string | null
  hire_date: string | null
  office_location: string | null
  office_hours: string | null
  phone_number: string | null
  contact_email: string | null
  bio: string | null
  email: string
  is_active: boolean
  is_teaching: boolean
  roles: string[]
}

export interface AdminDean {
  id: number
  user_id: number
  employee_id: string
  first_name: string
  last_name: string
  faculty_id: number
  faculty_name: string | null
  faculty_code: string | null
  title: string
  appointment_date: string
  term_start: string
  term_end: string | null
  office_location: string | null
  office_hours: string | null
  phone_number: string | null
  contact_email: string | null
  bio: string | null
  email: string
  is_active: boolean
}

export interface AdminFaculty {
  id: number
  name: string
  code: string
  description: string | null
  established_year: number | null
}

export interface DeanCreatePayload {
  email: string
  password: string
  first_name: string
  last_name: string
  employee_id?: string | null
  faculty_id: number
  title: string
  appointment_date: string
  term_start: string
  term_end?: string | null
  office_location?: string | null
  office_hours?: string | null
  phone_number?: string | null
  contact_email?: string | null
  bio?: string | null
  rfid_tag?: string | null
}

export interface DeanUpdatePayload {
  email?: string
  first_name?: string
  last_name?: string
  employee_id?: string | null
  faculty_id?: number
  title?: string
  appointment_date?: string
  term_start?: string
  term_end?: string | null
  office_location?: string | null
  office_hours?: string | null
  phone_number?: string | null
  contact_email?: string | null
  bio?: string | null
  rfid_tag?: string | null
  is_active?: boolean
}

export interface PromoteToDeanPayload {
  title: string
  office_location?: string | null
  office_hours?: string | null
  continue_teaching: boolean
  phone_number?: string | null
  contact_email?: string | null
  bio?: string | null
}

export interface ProfessorCreatePayload {
  email: string
  password: string
  first_name: string
  last_name: string
  employee_id?: string | null
  department_id: number
  title: ProfessorTitle
  specialization?: string | null
  hire_date?: string | null
  office_location?: string | null
  office_hours?: string | null
  phone_number?: string | null
  contact_email?: string | null
  bio?: string | null
  rfid_tag?: string | null
}

export interface ProfessorUpdatePayload {
  email?: string
  first_name?: string
  last_name?: string
  employee_id?: string | null
  department_id?: number | null
  title?: ProfessorTitle
  specialization?: string | null
  hire_date?: string | null
  office_location?: string | null
  office_hours?: string | null
  phone_number?: string | null
  contact_email?: string | null
  bio?: string | null
  rfid_tag?: string | null
  is_active?: boolean
}

export interface StudentUpdatePayload {
  email?: string
  first_name?: string
  last_name?: string
  student_number?: string
  enrollment_year?: number
  department_id?: number | null
  degree_plan_id?: number | null
  rfid_tag?: string | null
  is_active?: boolean
  academic_status?: AcademicStatus
  phone_number?: string | null
  date_of_birth?: string | null
  expected_graduation_year?: number | null
  gender?: Gender | null
}

// ─── Chat ────────────────────────────────────────────────────────────────────
export interface ChatMessage {
  id: number | string
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

export interface SourceReference {
  document: string
  relevance_score: number
}

export interface ChatResponse {
  response: string
  session_id: string
  sources?: SourceReference[]
  function_calls_executed?: number
  processing_time_ms?: number
}

export interface ChatSession {
  session_id: string
  message_count: number
  last_message_at: string
}

// ─── RAG ─────────────────────────────────────────────────────────────────────
export interface IngestResult {
  chunks_created: number
  source: string
}

// ─── Form Payloads ───────────────────────────────────────────────────────────
export interface CoursePayload {
  code: string
  name: string
  description?: string
  credits: number
  department_id: number
  offered_seasons?: string[]
}

export interface SchedulePayload {
  course_id: number
  semester: string
  instructor_name?: string
  day_of_week: string
  start_time: string
  end_time: string
  room?: string
  building?: string
}

export interface AnnouncementPayload {
  title: string
  content: string
  priority: AnnouncementPriority
  expires_at: string | null
  is_active?: boolean

  target_roles: AnnouncementRole[]
  faculty_id: number | null
  department_id: number | null
  course_id: number | null
  target_year: number | null
}

export interface FAQPayload {
  question: string
  answer: string
  category: string
}

// ─── Registration ────────────────────────────────────────────────────────────
export interface CurrentSemester {
  id: number
  name: string
  type: string
  year: number
  start_date: string
  end_date: string
  registration_opens_at: string
  registration_closes_at: string
  add_drop_closes_at: string
  is_current: boolean
  registration_open_now: boolean
  student_year_of_study: number | null
}

export interface RegistrationSection {
  id: number
  course_id: number
  section_code: string
  semester_id: number
  instructor_id: number | null
  instructor_name: string | null
  capacity: number
  enrolled_count: number
  seats_left: number
}

export interface EligibleCourse {
  course_id: number
  code: string
  name: string
  credits: number
  description: string | null
  course_year: number | null
  sections: RegistrationSection[]
}

export interface CartValidationResult {
  ok: boolean
  errors: string[]
  warnings: string[]
  total_credits: number
}

export interface RegistrationResultItem {
  enrollment_id: number
  section_id: number
  course_code: string
  course_name: string
  credits: number
}

export interface RegistrationResult {
  enrolled: RegistrationResultItem[]
  total_credits: number
}

// Admin

export interface AdminSemester {
  id: number
  name: string
  type: string
  year: number
  start_date: string
  end_date: string
  registration_opens_at: string
  registration_closes_at: string
  add_drop_closes_at: string
  is_current: boolean
}

export interface SemesterPayload {
  name: string
  type: string
  year: number
  start_date: string
  end_date: string
  registration_opens_at: string
  registration_closes_at: string
  add_drop_closes_at: string
  is_current?: boolean
}

export interface SemesterUpdatePayload {
  name?: string
  type?: string
  year?: number
  start_date?: string
  end_date?: string
  registration_opens_at?: string
  registration_closes_at?: string
  add_drop_closes_at?: string
  is_current?: boolean
}

export interface OpenSemesterResult {
  semester_id: number
  sections_created: number
  courses_skipped: number
  courses_without_season: number
}

export interface AdminCourseSection {
  id: number
  course_id: number
  course_code: string | null
  course_name: string | null
  semester_id: number
  semester_name: string | null
  section_code: string
  instructor_id: number | null
  instructor_name: string | null
  capacity: number
  enrolled_count: number
  seats_left: number
}

export interface CourseSectionPayload {
  course_id: number
  semester_id: number
  section_code: string
  instructor_id?: number | null
  capacity?: number
}

export interface CourseSectionUpdatePayload {
  section_code?: string
  instructor_id?: number | null
  capacity?: number
}

// ─── Section wizard (Step 6b) ───────────────────────────────────────────────

export interface SectionScheduleEntry {
  id?: number | null
  day_of_week: string
  start_time: string
  end_time: string
  room?: string | null
  building?: string | null
}

export interface SectionWithSchedules {
  section: AdminCourseSection
  schedules: SectionScheduleEntry[]
}

export interface SectionWithSchedulesPayload {
  instructor_id?: number | null
  capacity?: number
  section_code?: string
  schedules: SectionScheduleEntry[]
}

export interface SectionConflict {
  other_section_id: number
  other_course_code: string | null
  other_course_name: string | null
  other_section_code: string
  shared_year: number
  day_of_week: string
  start_time: string
  end_time: string
  other_start_time: string
  other_end_time: string
}
// ─── Attendance ─────────────────────────────────────────────────────────────
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused'

export interface AttendanceTodayClass {
  section_id: number
  course_id: number
  course_code: string
  course_name: string
  section_code: string
  day_of_week: string
  start_time: string
  end_time: string
  room: string | null
  building: string | null
  enrolled_count: number
}

export interface AttendanceRosterEntry {
  enrollment_id: number
  student_id: number
  student_number: string
  first_name: string
  last_name: string
  status: AttendanceStatus
  notes: string | null
}

export interface AttendanceRoster {
  section_id: number
  course_code: string
  course_name: string
  section_code: string
  session_date: string
  students: AttendanceRosterEntry[]
}

export interface AttendanceSaveEntry {
  enrollment_id: number
  status: AttendanceStatus
  notes?: string | null
}

export interface AttendanceSavePayload {
  session_date: string
  entries: AttendanceSaveEntry[]
}

export interface StudentCourseAttendance {
  course_id: number
  course_code: string
  course_name: string
  total_sessions: number
  present: number
  absent: number
  late: number
  excused: number
  attendance_pct: number
}

export interface AttendanceSession {
  session_date: string
  status: AttendanceStatus
  notes: string | null
}

export interface StudentCourseAttendanceDetail {
  course_id: number
  course_code: string
  course_name: string
  sessions: AttendanceSession[]
}
// ─── Professor dashboard ─────────────────────────────────────────────────────
export interface ProfTodayClass {
  section_id: number
  course_id: number
  course_code: string
  course_name: string
  section_code: string
  day_of_week: string
  start_time: string
  end_time: string
  room: string | null
  building: string | null
  enrolled_count: number
}

export interface ProfAtRiskStudent {
  student_id: number
  student_name: string
  student_number: string
  course_code: string | null
  attendance_pct: number | null
  total_grade: number | null
  reason: string
}

export interface ProfessorDashboard {
  current_semester: string | null
  stats: {
    courses: number
    students: number
    avg_attendance_pct: number | null
  }
  today_classes: ProfTodayClass[]
  at_risk: ProfAtRiskStudent[]
}
export interface CourseMaterial {
  id: number
  course_id: number
  course_code: string | null
  course_name: string | null
  title: string
  description: string | null
  filename: string
  content_type: string
  size_bytes: number
  uploaded_at: string
  uploader_name: string | null
}

export interface UploadMaterialPayload {
  courseId: number
  file: File
  title: string
  description?: string | null
}
export interface ChangePasswordPayload {
  current_password: string
  new_password: string
}
// ─── Department Head ────────────────────────────────────────────────────────
export interface HodProfile {
  id: number
  user_id: number | null
  employee_id: string
  first_name: string
  last_name: string
  title: string
  appointment_date: string | null
  term_start: string | null
  term_end: string | null
  department: { id: number; name: string; code: string } | null
  email: string | null
}
export interface HodDepartmentStats {
  professor_count: number
  student_count: number
  course_count: number
  average_gpa: number
  current_enrollment_count: number
}
export interface HodGpaBucket {
  bucket: 'A' | 'B' | 'C' | 'D' | 'F'
  count: number
}

export interface HodCourseEnrollment {
  code: string
  name: string
  count: number
}

export interface HodGpaByYear {
  year: number
  A: number
  B: number
  C: number
  D: number
  F: number
}

export interface HodAtRiskByYear {
  year: number
  count: number
}

export interface HodGpaBuckets {
  A: number
  B: number
  C: number
  D: number
  F: number
}

export interface HodGpaByYearSeason {
  year: number
  fall: HodGpaBuckets
  spring: HodGpaBuckets
}

export interface HodPassRate {
  code: string
  name: string
  total: number
  passed: number
  pass_rate: number
}

export interface HodProfessorGpa {
  professor_id: number
  name: string
  count: number
  avg_gpa: number
}

export interface HodAnalytics {
  gpa_distribution: HodGpaBucket[]
  enrollment_per_course: HodCourseEnrollment[]
  gpa_by_year: HodGpaByYear[]
  gpa_by_year_season: HodGpaByYearSeason[]
  at_risk_by_year: HodAtRiskByYear[]
  pass_rate_per_course: HodPassRate[]
  gpa_per_professor: HodProfessorGpa[]
}
export interface HodDepartmentProfessor {
  id: number
  employee_id: string
  first_name: string
  last_name: string
  title: string | null
  specialization: string | null
  email: string | null
}

export interface HodProfScheduleEntry {
  course_code: string
  course_name: string
  day_of_week: string
  start_time: string
  end_time: string
  room: string | null
  building: string | null
}

export interface HodProfSection {
  section_id: number
  section_code: string
  course_code: string
  course_name: string
  credits: number
  enrolled_count: number
}

export interface HodProfessorDetail {
  id: number
  employee_id: string
  first_name: string | null
  last_name: string | null
  title: string | null
  specialization: string | null
  office_location: string | null
  email: string | null
  department: { id: number; name: string; code: string } | null
  semester: string | null
  schedule: HodProfScheduleEntry[]
  sections: HodProfSection[]
  stats: {
    avg_gpa_assigned: number | null
    grades_count: number
    current_students: number
  }
}
export interface HodDepartmentStudent {
  id: number
  student_number: string
  first_name: string
  last_name: string
  enrollment_year: number
  year_level: number          // 1..5, where 5 means "5+"
  gpa: number
  credits_earned: number
  at_risk: boolean
  academic_status: string
}

export interface HodStudentAtRiskReason {
  course_code: string
  course_name: string
  reason: string
}

export interface HodStudentDetail {
  id: number
  student_number: string
  first_name: string
  last_name: string
  email: string | null
  enrollment_year: number
  year_level: number
  academic_status: string
  department: { id: number; name: string; code: string } | null
  transcript: Transcript
  at_risk: boolean
  at_risk_reasons: HodStudentAtRiskReason[]
}
export interface HodDepartmentCourse {
  id: number
  code: string
  name: string
  credits: number
  description: string | null
  offered_seasons: string[]
  instructor: string | null
  instructor_id: number | null
  is_active: boolean
  current_enrollment: number
  completed_count: number
  pass_rate: number | null
  avg_grade: number | null
}

export interface HodCourseSectionSchedule {
  day_of_week: string
  start_time: string
  end_time: string
  room: string | null
  building: string | null
}

export interface HodCourseSectionFull {
  section_id: number
  section_code: string
  instructor_name: string | null
  capacity: number
  enrolled_count: number
  schedule: HodCourseSectionSchedule[]
}

export interface HodCourseRosterEntry {
  student_id: number
  student_number: string
  first_name: string
  last_name: string
  year_level: number
  section_code: string
  total_grade: number | null
  grade_letter: string | null
  attendance_pct: number | null
  at_risk: boolean
}

export interface HodCourseDetail {
  id: number
  code: string
  name: string
  description: string | null
  credits: number
  is_active: boolean
  offered_seasons: string[]
  department: { id: number; name: string; code: string } | null
  instructor: {
    id: number
    name: string
    title: string | null
    specialization: string | null
  } | null
  semester: string | null
  sections: HodCourseSectionFull[]
  roster: HodCourseRosterEntry[]
  stats: {
    completed_count: number
    pass_rate: number | null
    avg_grade: number | null
    at_risk_count: number
  }
}
export interface HodScheduleEntry {
  schedule_id: number
  course_id: number
  course_code: string
  course_name: string
  section_id: number
  section_code: string
  instructor_id: number | null
  instructor_name: string | null
  day_of_week: string
  start_time: string
  end_time: string
  room: string | null
  building: string | null
}

export interface HodDepartmentSchedule {
  semester: string | null
  schedule: HodScheduleEntry[]
}
export interface HodDepartmentExam {
  id: number
  exam_type: string         // 'midterm' | 'final' | 'quiz' | 'practical'
  exam_date: string         // ISO date
  start_time: string
  end_time: string
  location: string | null
  section_id: number
  section_code: string
  enrolled_count: number
  course_id: number
  course_code: string
  course_name: string
  semester: string
  is_upcoming: boolean
}
export interface DeanProfile {
  id: number
  user_id?: number | null
  employee_id: string
  first_name: string
  last_name: string
  title: string
  appointment_date: string | null
  term_start: string | null
  term_end: string | null
  faculty: { id: number; name: string; code: string } | null
  email: string | null
}

export interface DeanFacultyStats {
  department_count: number
  professor_count: number
  student_count: number
  course_count: number
  average_gpa: number
  current_enrollment_count?: number
}
export interface DeanDepartmentSummary {
  id: number
  name: string
  code: string
  description: string | null
  head: { id: number; name: string } | null
  professor_count: number
  student_count: number
  course_count: number
  avg_gpa: number
  at_risk_count: number
}
export interface DeanDepartmentDetail {
  department: { id: number; code: string; name: string; description: string | null }
  head: {
    id: number
    name: string
    title: string
    term_start: string | null
    term_end: string | null
  } | null
  stats: {
    professor_count: number
    student_count: number
    course_count: number
    avg_gpa: number
    at_risk_count: number
  }
  professors: Array<{
    id: number
    name: string
    title: string | null
    specialization: string | null
  }>
  at_risk_students: Array<{
    student_number: string
    name: string
    year: string
    reasons: string
    reason_count: number
  }>
}
export interface DeanFacultyDepartmentHead {
  id: number
  employee_id: string
  name: string
  title: string
  department: string | null
  department_id: number | null
  term_start: string | null
  term_end: string | null
}
export interface DeanFacultyProfessor {
  id: number
  name: string
  title: string | null
  department: string
  department_id: number
}

export interface CreateDepartmentPayload {
  name: string
  code: string
  description?: string | null
  head_dept_head_id?: number | null
  head_professor_id?: number | null
}
export interface DeanScheduleEntry {
  schedule_id: number
  course_id: number
  course_code: string
  course_name: string
  section_id: number
  section_code: string
  department_id: number
  department_code: string
  instructor_id: number | null
  instructor_name: string | null
  day_of_week: string
  start_time: string
  end_time: string
  room: string | null
  building: string | null
}

export interface DeanFacultySchedule {
  semester: string | null
  schedule: DeanScheduleEntry[]
}

export interface DeanExamEntry {
  id: number
  exam_type: string
  exam_date: string
  start_time: string
  end_time: string
  location: string | null
  section_id: number
  section_code: string
  enrolled_count: number
  course_id: number
  course_code: string
  course_name: string
  department_id: number
  department_code: string
  semester: string
  is_upcoming: boolean
}
