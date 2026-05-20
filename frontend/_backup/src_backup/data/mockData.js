// ─── Mock data representing what the FastAPI backend will return ───────────

export const mockStudentProfile = {
  id: 1,
  user_id: 2,
  student_number: '88374',
  first_name: 'Mostafa',
  last_name: 'Hussein',
  department_id: 1,
  department_name: 'Computer & Communications Engineering',
  degree_plan_id: 1,
  enrollment_year: 2021,
};

export const mockGPA = {
  gpa: 3.45,
  total_credits_earned: 78,
  total_credits_attempted: 82,
};

export const mockCourses = [
  { id: 1, course_id: 5, course_code: 'CCE301', course_name: 'Digital Signal Processing', credits: 3, semester: 'Spring 2026', grade: null, status: 'enrolled', instructor: 'Dr. Ahmad Khalil', room: '301', building: 'Engineering Building' },
  { id: 2, course_id: 6, course_code: 'CCE302', course_name: 'Computer Networks', credits: 3, semester: 'Spring 2026', grade: null, status: 'enrolled', instructor: 'Dr. Sara Mansour', room: '205', building: 'Engineering Building' },
  { id: 3, course_id: 7, course_code: 'CCE303', course_name: 'Embedded Systems', credits: 3, semester: 'Spring 2026', grade: null, status: 'enrolled', instructor: 'Dr. Rabih Wazneh', room: '102', building: 'Engineering Building' },
  { id: 4, course_id: 3, course_code: 'CCE201', course_name: 'Data Structures', credits: 3, semester: 'Fall 2025', grade: 'A', status: 'completed', instructor: 'Dr. Ahmad Khalil', room: '301', building: 'Engineering Building' },
  { id: 5, course_id: 4, course_code: 'CCE202', course_name: 'Algorithms', credits: 3, semester: 'Fall 2025', grade: 'B+', status: 'completed', instructor: 'Dr. Sara Mansour', room: '205', building: 'Engineering Building' },
  { id: 6, course_id: 2, course_code: 'CCE102', course_name: 'Circuit Analysis', credits: 3, semester: 'Fall 2024', grade: 'A-', status: 'completed', instructor: 'Dr. Khalil Ahmad', room: '110', building: 'Engineering Building' },
];

export const mockSchedule = [
  { id: 1, course_code: 'CCE301', course_name: 'Digital Signal Processing', instructor: 'Dr. Ahmad Khalil', day: 'Monday', start_time: '08:00', end_time: '09:30', room: '301', building: 'Engineering Building' },
  { id: 2, course_code: 'CCE302', course_name: 'Computer Networks', instructor: 'Dr. Sara Mansour', day: 'Monday', start_time: '10:00', end_time: '11:30', room: '205', building: 'Engineering Building' },
  { id: 3, course_code: 'CCE303', course_name: 'Embedded Systems', instructor: 'Dr. Rabih Wazneh', day: 'Tuesday', start_time: '08:00', end_time: '09:30', room: '102', building: 'Engineering Building' },
  { id: 4, course_code: 'CCE301', course_name: 'Digital Signal Processing', instructor: 'Dr. Ahmad Khalil', day: 'Wednesday', start_time: '08:00', end_time: '09:30', room: '301', building: 'Engineering Building' },
  { id: 5, course_code: 'CCE302', course_name: 'Computer Networks', instructor: 'Dr. Sara Mansour', day: 'Wednesday', start_time: '10:00', end_time: '11:30', room: '205', building: 'Engineering Building' },
  { id: 6, course_code: 'CCE303', course_name: 'Embedded Systems', instructor: 'Dr. Rabih Wazneh', day: 'Thursday', start_time: '08:00', end_time: '09:30', room: '102', building: 'Engineering Building' },
];

export const mockDegreeProgress = {
  degree_plan_name: "CCE Bachelor's Degree Plan",
  total_credits_required: 160,
  credits_completed: 78,
  completion_percentage: 48.75,
  remaining_courses: [
    { course_id: 10, course_code: 'CCE401', course_name: 'Computer Networks II', credits: 3, is_elective: false },
    { course_id: 11, course_code: 'CCE402', course_name: 'Wireless Communications', credits: 3, is_elective: false },
    { course_id: 12, course_code: 'CCE403', course_name: 'VLSI Design', credits: 3, is_elective: false },
    { course_id: 13, course_code: 'CCE404', course_name: 'Machine Learning', credits: 3, is_elective: true },
    { course_id: 14, course_code: 'CCE405', course_name: 'IoT Systems', credits: 3, is_elective: true },
    { course_id: 15, course_code: 'CCE490', course_name: 'Final Year Project', credits: 6, is_elective: false },
  ],
};

export const mockExams = [
  { id: 1, course_code: 'CCE301', course_name: 'Digital Signal Processing', semester: 'Spring 2026', exam_type: 'midterm', exam_date: '2026-03-15', start_time: '09:00', end_time: '11:00', location: 'Hall A' },
  { id: 2, course_code: 'CCE302', course_name: 'Computer Networks', semester: 'Spring 2026', exam_type: 'midterm', exam_date: '2026-03-17', start_time: '09:00', end_time: '11:00', location: 'Hall B' },
  { id: 3, course_code: 'CCE303', course_name: 'Embedded Systems', semester: 'Spring 2026', exam_type: 'midterm', exam_date: '2026-03-19', start_time: '13:00', end_time: '15:00', location: 'Hall A' },
  { id: 4, course_code: 'CCE301', course_name: 'Digital Signal Processing', semester: 'Spring 2026', exam_type: 'final', exam_date: '2026-06-10', start_time: '09:00', end_time: '12:00', location: 'Hall A' },
  { id: 5, course_code: 'CCE302', course_name: 'Computer Networks', semester: 'Spring 2026', exam_type: 'final', exam_date: '2026-06-12', start_time: '09:00', end_time: '12:00', location: 'Hall B' },
  { id: 6, course_code: 'CCE303', course_name: 'Embedded Systems', semester: 'Spring 2026', exam_type: 'final', exam_date: '2026-06-14', start_time: '13:00', end_time: '16:00', location: 'Hall C' },
];

export const mockFinancial = {
  total_due: 15000,
  total_paid: 10000,
  balance: 5000,
  records: [
    { id: 1, semester: 'Spring 2026', total_amount: 5000, paid_amount: 3000, due_date: '2026-02-15', status: 'partial', payment_date: '2026-02-10T00:00:00' },
    { id: 2, semester: 'Fall 2025', total_amount: 5000, paid_amount: 5000, due_date: '2025-09-15', status: 'paid', payment_date: '2025-09-12T00:00:00' },
    { id: 3, semester: 'Spring 2025', total_amount: 5000, paid_amount: 2000, due_date: '2025-02-15', status: 'partial', payment_date: '2025-02-01T00:00:00' },
  ],
};

// ─── Admin mock data ────────────────────────────────────────────────────────

export const mockDepartments = [
  { id: 1, name: 'Computer & Communications Engineering', code: 'CCE', head_of_department: 'Dr. Rabih Wazneh', building: 'Engineering Building', contact_email: 'cce@iul.edu.lb', contact_phone: '+961-1-123456' },
  { id: 2, name: 'Civil Engineering', code: 'CE', head_of_department: 'Dr. Ahmad Nassar', building: 'Engineering Building', contact_email: 'ce@iul.edu.lb', contact_phone: '+961-1-123457' },
  { id: 3, name: 'Business Administration', code: 'BA', head_of_department: 'Dr. Layla Hassan', building: 'Business Building', contact_email: 'ba@iul.edu.lb', contact_phone: '+961-1-123458' },
];

export const mockAllCourses = [
  { id: 1, code: 'CCE101', name: 'Introduction to Programming', description: 'Fundamentals of programming using Python.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Fall', is_active: true, prerequisites: [] },
  { id: 2, code: 'CCE102', name: 'Circuit Analysis', description: 'Basic electrical circuit analysis.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Fall', is_active: true, prerequisites: [] },
  { id: 3, code: 'CCE201', name: 'Data Structures', description: 'Study of fundamental data structures and algorithms.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Spring', is_active: true, prerequisites: [{ prerequisite_code: 'CCE101', prerequisite_name: 'Introduction to Programming' }] },
  { id: 4, code: 'CCE202', name: 'Algorithms', description: 'Design and analysis of algorithms.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Spring', is_active: true, prerequisites: [{ prerequisite_code: 'CCE201', prerequisite_name: 'Data Structures' }] },
  { id: 5, code: 'CCE301', name: 'Digital Signal Processing', description: 'Theory and applications of DSP.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Spring', is_active: true, prerequisites: [] },
  { id: 6, code: 'CCE302', name: 'Computer Networks', description: 'Fundamentals of computer networking.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Both', is_active: true, prerequisites: [] },
  { id: 7, code: 'CCE303', name: 'Embedded Systems', description: 'Design and programming of embedded systems.', credits: 3, department_id: 1, department_name: 'CCE', semester_offered: 'Spring', is_active: true, prerequisites: [] },
  { id: 8, code: 'CCE490', name: 'Final Year Project', description: 'Capstone research and development project.', credits: 6, department_id: 1, department_name: 'CCE', semester_offered: 'Both', is_active: true, prerequisites: [] },
];

export const mockAllSchedules = [
  { id: 1, course_id: 5, course_code: 'CCE301', course_name: 'Digital Signal Processing', semester: 'Spring 2026', instructor_name: 'Dr. Ahmad Khalil', day_of_week: 'Monday', start_time: '08:00', end_time: '09:30', room: '301', building: 'Engineering Building' },
  { id: 2, course_id: 6, course_code: 'CCE302', course_name: 'Computer Networks', semester: 'Spring 2026', instructor_name: 'Dr. Sara Mansour', day_of_week: 'Monday', start_time: '10:00', end_time: '11:30', room: '205', building: 'Engineering Building' },
  { id: 3, course_id: 7, course_code: 'CCE303', course_name: 'Embedded Systems', semester: 'Spring 2026', instructor_name: 'Dr. Rabih Wazneh', day_of_week: 'Tuesday', start_time: '08:00', end_time: '09:30', room: '102', building: 'Engineering Building' },
];

export const mockAnnouncements = [
  { id: 1, title: 'Spring 2026 Registration Open', content: 'Registration for Spring 2026 is now open. Please log in to the portal to register for your courses.', department_id: null, priority: 'high', is_active: true, created_at: '2026-01-15T10:00:00', expires_at: '2026-02-15T23:59:59' },
  { id: 2, title: 'CCE Lab Maintenance', content: 'The CCE computer lab will be closed for maintenance on January 20th from 8 AM to 4 PM.', department_id: 1, priority: 'medium', is_active: true, created_at: '2026-01-10T09:00:00', expires_at: '2026-01-21T00:00:00' },
  { id: 3, title: 'Scholarship Applications Open', content: 'Applications for the 2026-2027 academic year scholarships are now open. Deadline: March 1st, 2026.', department_id: null, priority: 'high', is_active: true, created_at: '2026-01-05T08:00:00', expires_at: '2026-03-01T23:59:59' },
];

export const mockFAQs = [
  { id: 1, question: 'How do I request a transcript?', answer: 'Visit the registrar\'s office with your student ID and fill out the transcript request form. Processing takes 3-5 business days.', category: 'administrative', is_active: true },
  { id: 2, question: 'What is the grading scale?', answer: 'A: 90-100 (4.0), B+: 85-89 (3.5), B: 80-84 (3.0), C+: 75-79 (2.5), C: 70-74 (2.0), D: 60-69 (1.0), F: below 60 (0.0)', category: 'academic', is_active: true },
  { id: 3, question: 'What are the library hours?', answer: 'The library is open Monday to Friday from 8:00 AM to 8:00 PM, and Saturday from 9:00 AM to 4:00 PM.', category: 'student_services', is_active: true },
  { id: 4, question: 'How do I add or drop a course?', answer: 'Log in to the student portal, navigate to Course Registration, and use the Add/Drop feature. This is available only during the designated add/drop period.', category: 'registration', is_active: true },
];

export const mockAdminStats = {
  total_students: 150,
  total_courses: 45,
  total_departments: 5,
  total_conversations: 1230,
  active_announcements: 3,
};

export const mockChatMessages = [
  { id: 1, role: 'assistant', content: 'Hello! I\'m your IUL Smart Assistant. I can help you with course information, your schedule, degree progress, and much more. What would you like to know?', created_at: new Date().toISOString() },
];
