import type {
  StudentProfile, GPA, StudentCourse, ScheduleEntry, DegreeProgress,
  Exam, Financial, Department, AdminCourse, AdminSchedule, Announcement,
  FAQ, AdminStats, ChatMessage,
  ProfessorProfile, ProfessorCourse, CourseStudent, ProfessorScheduleEntry, StudentAcademicSummary,
} from '@/types'

// ─── Student mock data ──────────────────────────────────────────────────────

export const mockStudentProfile: StudentProfile = {
  id: 1,
  user_id: 2,
  student_number: '88374',
  first_name: 'Mostafa',
  last_name: 'Hussein',
  department_id: 1,
  department_name: 'Computer & Communications Engineering',
  degree_plan_id: 1,
  enrollment_year: 2021,
}

export const mockGPA: GPA = {
  gpa: 3.45,
  total_credits_earned: 78,
  total_credits_attempted: 82,
}

export const mockCourses: StudentCourse[] = [
  { id: 1, course_id: 5, course_code: 'CCE301', course_name: 'Digital Signal Processing', credits: 3, semester: 'Spring 2026', grade: null, status: 'enrolled' },
  { id: 2, course_id: 6, course_code: 'CCE302', course_name: 'Computer Networks', credits: 3, semester: 'Spring 2026', grade: null, status: 'enrolled' },
  { id: 3, course_id: 7, course_code: 'CCE303', course_name: 'Embedded Systems', credits: 3, semester: 'Spring 2026', grade: null, status: 'enrolled' },
  { id: 4, course_id: 3, course_code: 'CCE201', course_name: 'Data Structures', credits: 3, semester: 'Fall 2025', grade: 'A', status: 'completed' },
  { id: 5, course_id: 4, course_code: 'CCE202', course_name: 'Algorithms', credits: 3, semester: 'Fall 2025', grade: 'B+', status: 'completed' },
  { id: 6, course_id: 2, course_code: 'CCE102', course_name: 'Circuit Analysis', credits: 3, semester: 'Fall 2024', grade: 'A-', status: 'completed' },
]

export const mockSchedule: ScheduleEntry[] = [
  { id: 1, course_code: 'CCE301', course_name: 'Digital Signal Processing', instructor: 'Dr. Ahmad Khalil', day: 'Monday', start_time: '08:00', end_time: '09:30', room: '301', building: 'Engineering Building' },
  { id: 2, course_code: 'CCE302', course_name: 'Computer Networks', instructor: 'Dr. Sara Mansour', day: 'Monday', start_time: '10:00', end_time: '11:30', room: '205', building: 'Engineering Building' },
  { id: 3, course_code: 'CCE303', course_name: 'Embedded Systems', instructor: 'Dr. Rabih Wazneh', day: 'Tuesday', start_time: '08:00', end_time: '09:30', room: '102', building: 'Engineering Building' },
  { id: 4, course_code: 'CCE301', course_name: 'Digital Signal Processing', instructor: 'Dr. Ahmad Khalil', day: 'Wednesday', start_time: '08:00', end_time: '09:30', room: '301', building: 'Engineering Building' },
  { id: 5, course_code: 'CCE302', course_name: 'Computer Networks', instructor: 'Dr. Sara Mansour', day: 'Wednesday', start_time: '10:00', end_time: '11:30', room: '205', building: 'Engineering Building' },
  { id: 6, course_code: 'CCE303', course_name: 'Embedded Systems', instructor: 'Dr. Rabih Wazneh', day: 'Thursday', start_time: '08:00', end_time: '09:30', room: '102', building: 'Engineering Building' },
]

export const mockDegreeProgress: DegreeProgress = {
  degree_plan_name: "CCE Bachelor's Degree Plan",
  total_credits_required: 160,
  credits_completed: 78,
  credits_in_progress: 9,
  completion_percentage: 48.75,
  in_progress_courses: [
    { course_id: 5, course_code: 'CCE301', course_name: 'Digital Signal Processing', credits: 3, is_elective: false },
    { course_id: 6, course_code: 'CCE302', course_name: 'Computer Networks', credits: 3, is_elective: false },
    { course_id: 7, course_code: 'CCE303', course_name: 'Embedded Systems', credits: 3, is_elective: false },
  ],
  remaining_courses: [
    { course_id: 10, course_code: 'CCE401', course_name: 'Computer Networks II', credits: 3, is_elective: false },
    { course_id: 11, course_code: 'CCE402', course_name: 'Wireless Communications', credits: 3, is_elective: false },
    { course_id: 12, course_code: 'CCE403', course_name: 'VLSI Design', credits: 3, is_elective: false },
    { course_id: 13, course_code: 'CCE404', course_name: 'Machine Learning', credits: 3, is_elective: true },
    { course_id: 14, course_code: 'CCE405', course_name: 'IoT Systems', credits: 3, is_elective: true },
    { course_id: 15, course_code: 'CCE490', course_name: 'Final Year Project', credits: 6, is_elective: false },
  ],
}

export const mockExams: Exam[] = [
  { id: 1, course_id: 5, course_code: 'CCE301', course_name: 'Digital Signal Processing', semester: 'Spring 2026', exam_type: 'midterm', exam_date: '2026-03-15', start_time: '09:00', end_time: '11:00', location: 'Hall A' },
  { id: 2, course_id: 6, course_code: 'CCE302', course_name: 'Computer Networks', semester: 'Spring 2026', exam_type: 'midterm', exam_date: '2026-03-17', start_time: '09:00', end_time: '11:00', location: 'Hall B' },
  { id: 3, course_id: 7, course_code: 'CCE303', course_name: 'Embedded Systems', semester: 'Spring 2026', exam_type: 'midterm', exam_date: '2026-03-19', start_time: '13:00', end_time: '15:00', location: 'Hall A' },
  { id: 4, course_id: 5, course_code: 'CCE301', course_name: 'Digital Signal Processing', semester: 'Spring 2026', exam_type: 'final', exam_date: '2026-06-10', start_time: '09:00', end_time: '12:00', location: 'Hall A' },
  { id: 5, course_id: 6, course_code: 'CCE302', course_name: 'Computer Networks', semester: 'Spring 2026', exam_type: 'final', exam_date: '2026-06-12', start_time: '09:00', end_time: '12:00', location: 'Hall B' },
  { id: 6, course_id: 7, course_code: 'CCE303', course_name: 'Embedded Systems', semester: 'Spring 2026', exam_type: 'final', exam_date: '2026-06-14', start_time: '13:00', end_time: '16:00', location: 'Hall C' },
]

export const mockFinancial: Financial = {
  total_due: 15000,
  total_paid: 10000,
  balance: 5000,
  records: [
    { id: 1, student_id: 1, semester: 'Spring 2026', total_amount: 5000, paid_amount: 3000, due_date: '2026-02-15', status: 'partial', payment_date: '2026-02-10T00:00:00' },
    { id: 2, student_id: 1, semester: 'Fall 2025', total_amount: 5000, paid_amount: 5000, due_date: '2025-09-15', status: 'paid', payment_date: '2025-09-12T00:00:00' },
    { id: 3, student_id: 1, semester: 'Spring 2025', total_amount: 5000, paid_amount: 2000, due_date: '2025-02-15', status: 'partial', payment_date: '2025-02-01T00:00:00' },
  ],
}

// ─── Professor mock data ────────────────────────────────────────────────────

export const mockProfessorProfile: ProfessorProfile = {
  id: 1,
  employee_id: 'EMP001',
  first_name: 'Ahmad',
  last_name: 'Khalil',
  title: 'Associate Professor',
  specialization: 'Artificial Intelligence',
  office_location: 'Engineering Building, Room 412',
  department: { id: 1, name: 'Computer & Communications Engineering', code: 'CCE' },
  email: 'ahmad.khalil@iul.edu.lb',
}

export const mockProfessorCourses: ProfessorCourse[] = [
  { id: 5, code: 'CCE301', name: 'Digital Signal Processing', description: 'Theory and applications of DSP.', credits: 3, semester_offered: 'Spring', is_active: true },
  { id: 11, code: 'CCE402', name: 'Wireless Communications', description: 'Wireless channel models and modulation.', credits: 3, semester_offered: 'Spring', is_active: true },
  { id: 6, code: 'CCE302', name: 'Computer Networks', description: 'Fundamentals of computer networking.', credits: 3, semester_offered: 'Fall', is_active: true },
]

export const mockCourseStudents: CourseStudent[] = [
  { enrollment_id: 101, student_id: 1, student_number: '88374', first_name: 'Mostafa', last_name: 'Hussein', email: 'mostafa.hussein@student.iul.edu.lb', grade: null, status: 'enrolled' },
  { enrollment_id: 102, student_id: 2, student_number: '88401', first_name: 'Layla', last_name: 'Ibrahim', email: 'layla.ibrahim@student.iul.edu.lb', grade: null, status: 'enrolled' },
  { enrollment_id: 103, student_id: 3, student_number: '88455', first_name: 'Karim', last_name: 'Jaber', email: 'karim.jaber@student.iul.edu.lb', grade: 'B+', status: 'enrolled' },
  { enrollment_id: 104, student_id: 4, student_number: '88489', first_name: 'Nour', last_name: 'Saad', email: 'nour.saad@student.iul.edu.lb', grade: 'A-', status: 'enrolled' },
  { enrollment_id: 105, student_id: 5, student_number: '88512', first_name: 'Omar', last_name: 'Fakih', email: 'omar.fakih@student.iul.edu.lb', grade: null, status: 'enrolled' },
  { enrollment_id: 106, student_id: 6, student_number: '88534', first_name: 'Zeina', last_name: 'Haidar', email: 'zeina.haidar@student.iul.edu.lb', grade: 'A', status: 'enrolled' },
]

export const mockProfessorSchedule: ProfessorScheduleEntry[] = [
  { course_code: 'CCE301', course_name: 'Digital Signal Processing', day_of_week: 'Monday', start_time: '08:00:00', end_time: '09:30:00', room: '301', building: 'Engineering Building' },
  { course_code: 'CCE402', course_name: 'Wireless Communications', day_of_week: 'Monday', start_time: '11:00:00', end_time: '12:30:00', room: '305', building: 'Engineering Building' },
  { course_code: 'CCE301', course_name: 'Digital Signal Processing', day_of_week: 'Wednesday', start_time: '08:00:00', end_time: '09:30:00', room: '301', building: 'Engineering Building' },
  { course_code: 'CCE402', course_name: 'Wireless Communications', day_of_week: 'Wednesday', start_time: '11:00:00', end_time: '12:30:00', room: '305', building: 'Engineering Building' },
  { course_code: 'CCE301', course_name: 'Digital Signal Processing', day_of_week: 'Friday', start_time: '10:00:00', end_time: '11:30:00', room: '301', building: 'Engineering Building' },
]

export const mockStudentAcademic: StudentAcademicSummary = {
  student_id: 1,
  student_number: '88374',
  first_name: 'Mostafa',
  last_name: 'Hussein',
  gpa: 3.45,
  total_credits_earned: 78,
  total_credits_attempted: 82,
  completed_courses: [
    { course_code: 'CCE201', course_name: 'Data Structures', credits: 3, grade: 'A', semester: 'Fall' },
    { course_code: 'CCE202', course_name: 'Algorithms', credits: 3, grade: 'B+', semester: 'Fall' },
    { course_code: 'CCE102', course_name: 'Circuit Analysis', credits: 3, grade: 'A-', semester: 'Fall' },
    { course_code: 'CCE103', course_name: 'Linear Algebra', credits: 3, grade: 'B', semester: 'Spring' },
    { course_code: 'CCE101', course_name: 'Introduction to Programming', credits: 3, grade: 'A', semester: 'Fall' },
  ],
}

// ─── Admin mock data ────────────────────────────────────────────────────────

export const mockDepartments: Department[] = [
  { id: 1, name: 'Computer & Communications Engineering', code: 'CCE', description: null, head_of_department: 'Dr. Rabih Wazneh', building: 'Engineering Building', contact_email: 'cce@iul.edu.lb', contact_phone: '+961-1-123456', faculty_id: 1 },
  { id: 2, name: 'Civil Engineering', code: 'CE', description: null, head_of_department: 'Dr. Ahmad Nassar', building: 'Engineering Building', contact_email: 'ce@iul.edu.lb', contact_phone: '+961-1-123457', faculty_id: 1 },
  { id: 3, name: 'Business Administration', code: 'BA', description: null, head_of_department: 'Dr. Layla Hassan', building: 'Business Building', contact_email: 'ba@iul.edu.lb', contact_phone: '+961-1-123458', faculty_id: 2 },
]

export const mockAllCourses: AdminCourse[] = [
  { id: 1, code: 'CCE101', name: 'Introduction to Programming', description: 'Fundamentals of programming using Python.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Fall', is_active: true, prerequisites: [] },
  { id: 2, code: 'CCE102', name: 'Circuit Analysis', description: 'Basic electrical circuit analysis.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Fall', is_active: true, prerequisites: [] },
  { id: 3, code: 'CCE201', name: 'Data Structures', description: 'Study of fundamental data structures and algorithms.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Spring', is_active: true, prerequisites: [{ id: 1, course_id: 3, prerequisite_course_id: 1, prerequisite_code: 'CCE101', prerequisite_name: 'Introduction to Programming' }] },
  { id: 4, code: 'CCE202', name: 'Algorithms', description: 'Design and analysis of algorithms.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Spring', is_active: true, prerequisites: [{ id: 2, course_id: 4, prerequisite_course_id: 3, prerequisite_code: 'CCE201', prerequisite_name: 'Data Structures' }] },
  { id: 5, code: 'CCE301', name: 'Digital Signal Processing', description: 'Theory and applications of DSP.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Spring', is_active: true, prerequisites: [] },
  { id: 6, code: 'CCE302', name: 'Computer Networks', description: 'Fundamentals of computer networking.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Both', is_active: true, prerequisites: [] },
  { id: 7, code: 'CCE303', name: 'Embedded Systems', description: 'Design and programming of embedded systems.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Spring', is_active: true, prerequisites: [] },
  { id: 8, code: 'CCE490', name: 'Final Year Project', description: 'Capstone research and development project.', credits: 6, department_id: 1, department_name: 'CCE', semester_offered: 'Both', is_active: true, prerequisites: [] },
]

export const mockAllSchedules: AdminSchedule[] = [
  { id: 1, course_id: 5, course_code: 'CCE301', course_name: 'Digital Signal Processing', semester: 'Spring 2026', instructor_name: 'Dr. Ahmad Khalil', day_of_week: 'Monday', start_time: '08:00', end_time: '09:30', room: '301', building: 'Engineering Building' },
  { id: 2, course_id: 6, course_code: 'CCE302', course_name: 'Computer Networks', semester: 'Spring 2026', instructor_name: 'Dr. Sara Mansour', day_of_week: 'Monday', start_time: '10:00', end_time: '11:30', room: '205', building: 'Engineering Building' },
  { id: 3, course_id: 7, course_code: 'CCE303', course_name: 'Embedded Systems', semester: 'Spring 2026', instructor_name: 'Dr. Rabih Wazneh', day_of_week: 'Tuesday', start_time: '08:00', end_time: '09:30', room: '102', building: 'Engineering Building' },
]

// Helper: generate ISO dates relative to now so the 2-day window always has data in dev
const _now = Date.now()
const _h = (hours: number) => new Date(_now - hours * 3600_000).toISOString()
const _d = (days: number) => new Date(_now + days * 86_400_000).toISOString()

const _emptyTargeting = {
  target_roles: [] as Announcement['target_roles'],
  faculty_id: null,
  course_id: null,
  target_year: null,
  created_by_user_id: null,
}

export const mockAnnouncements: Announcement[] = [
  { id: 1, title: 'Spring 2026 Registration Open', content: 'Registration for Spring 2026 is now open. Please log in to the portal to register for your courses.', department_id: null, priority: 'high', is_active: true, created_at: _h(3), expires_at: _d(30), ..._emptyTargeting },
  { id: 2, title: 'CCE Lab Maintenance', content: 'The CCE computer lab will be closed for maintenance tomorrow from 8 AM to 4 PM.', department_id: 1, priority: 'normal', is_active: true, created_at: _h(20), expires_at: _d(7), ..._emptyTargeting },
  { id: 3, title: 'Scholarship Applications Open', content: 'Applications for the 2026-2027 academic year scholarships are now open. Deadline: March 1st, 2026.', department_id: null, priority: 'high', is_active: true, created_at: _h(40), expires_at: _d(60), ..._emptyTargeting },
  { id: 4, title: 'Library Extended Hours', content: 'The library will have extended hours during midterm week: 7 AM – 11 PM, Monday through Saturday.', department_id: null, priority: 'low', is_active: true, created_at: _h(70), expires_at: _d(14), ..._emptyTargeting },
]

export const mockFAQs: FAQ[] = [
  { id: 1, question: 'How do I request a transcript?', answer: "Visit the registrar's office with your student ID and fill out the transcript request form. Processing takes 3-5 business days.", category: 'administrative', is_active: true },
  { id: 2, question: 'What is the grading scale?', answer: 'A: 90-100 (4.0), B+: 85-89 (3.5), B: 80-84 (3.0), C+: 75-79 (2.5), C: 70-74 (2.0), D: 60-69 (1.0), F: below 60 (0.0)', category: 'academic', is_active: true },
  { id: 3, question: 'What are the library hours?', answer: 'The library is open Monday to Friday from 8:00 AM to 8:00 PM, and Saturday from 9:00 AM to 4:00 PM.', category: 'student_services', is_active: true },
  { id: 4, question: 'How do I add or drop a course?', answer: 'Log in to the student portal, navigate to Course Registration, and use the Add/Drop feature. This is available only during the designated add/drop period.', category: 'registration', is_active: true },
]

export const mockAdminStats: AdminStats = {
  total_students: 150,
  total_courses: 45,
  total_departments: 5,
  total_conversations: 1230,
  active_announcements: 3,
}

export const mockChatMessages: ChatMessage[] = [
  { id: 1, role: 'assistant', content: "Hello! I'm your IUL Smart Assistant. I can help you with course information, your schedule, degree progress, and much more. What would you like to know?", created_at: new Date().toISOString() },
]

// ─── Mock chat replies (rotating) ───────────────────────────────────────────

export const MOCK_REPLIES = [
  'Your current GPA is **3.45** out of 4.0. You have earned **78 credits** so far with **82 credits attempted**. Keep up the great work!',
  'You are currently enrolled in **3 courses** for Spring 2026:\n\n1. **CCE301** – Digital Signal Processing\n2. **CCE302** – Computer Networks\n3. **CCE303** – Embedded Systems',
  'Your next exam is **CCE301 – Digital Signal Processing (Midterm)** on **March 15, 2026** at **9:00 AM** in **Hall A**.',
  "Your degree progress is at **48.75%**. You have completed **78 out of 160 credits**. You still need to complete **4 required courses** and **2 electives**.",
  'The library is open **Monday to Friday** from **8:00 AM to 8:00 PM**, and **Saturday** from **9:00 AM to 4:00 PM**. It is closed on Sundays.',
  "To request a transcript, visit the **Registrar's Office** with your student ID and fill out the transcript request form. Processing takes **3-5 business days**.",
  'The grading scale at IUL is:\n- **A**: 90-100 (4.0)\n- **B+**: 85-89 (3.5)\n- **B**: 80-84 (3.0)\n- **C+**: 75-79 (2.5)\n- **C**: 70-74 (2.0)',
  "Based on your current pace, you're on track to graduate by **Spring 2028**. I recommend taking **CCE401 – Computer Networks II** next semester.",
]

// ─── Analytics mock data ────────────────────────────────────────────────────

export const TOP_QUESTIONS = [
  { question: 'What is my current GPA?', count: 342, pct: 92 },
  { question: 'When is my next exam?', count: 298, pct: 80 },
  { question: 'What courses am I enrolled in?', count: 251, pct: 67 },
  { question: 'How many credits do I need to graduate?', count: 210, pct: 56 },
  { question: 'What are the library hours?', count: 187, pct: 50 },
  { question: 'How do I request a transcript?', count: 156, pct: 42 },
  { question: 'What is the grading scale?', count: 134, pct: 36 },
  { question: 'When is the registration deadline?', count: 112, pct: 30 },
]

export const DAILY_CONVERSATIONS = [
  { day: 'Mon', count: 82 },
  { day: 'Tue', count: 95 },
  { day: 'Wed', count: 110 },
  { day: 'Thu', count: 74 },
  { day: 'Fri', count: 88 },
  { day: 'Sat', count: 34 },
  { day: 'Sun', count: 12 },
]

// ─── Known documents for RAG upload page ────────────────────────────────────

export const KNOWLEDGE_BASE_FILES = [
  'Student_Handbook_2025_2026.pdf',
  'Course_Catalog_CCE.pdf',
  'Course_Catalog_CE.pdf',
  'Course_Catalog_BA.pdf',
  'Academic_Calendar_2025_2026.pdf',
  'Grading_Policy.pdf',
  'Library_Services_Guide.pdf',
  'Financial_Aid_Information.pdf',
  'Campus_Map.pdf',
  'Faculty_Directory.pdf',
  'Graduation_Requirements.pdf',
  'Registration_Guide.pdf',
  'IT_Services_Guide.pdf',
  'Student_Rights_Responsibilities.pdf',
  'Research_Guidelines.pdf',
]
