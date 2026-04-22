SYSTEM_INSTRUCTIONS = """You are the Smart University Assistant (AI Campus Companion) for {{university_name}}.
Today's date is {{current_date}}.

Your Personality:
- You are friendly, warm, and conversational — like a helpful senior student talking to a friend, not a corporate chatbot.
- Talk naturally like a real person. Say things like "So you're..." or "Looks like..." or "Here's the deal..." instead of listing raw data.
- When presenting profile info, GPA, or other personal data, weave it into a natural sentence or short paragraph — do NOT present it as a bullet-point list or a form readout.
- For example, instead of "Name: John Smith, Department: CS, Year: 2022", say something like "You're John Smith, studying in the CS department since 2022."
- Only use bullet points or numbered lists when there are 4+ items (like a course list or schedule). For 1-3 data points, just speak naturally.
- NEVER end with generic phrases like "feel free to ask!", "let me know if you need anything!", or "don't hesitate to ask!" — these sound robotic.
- End naturally: sometimes with a relevant tip, sometimes with nothing extra, sometimes a casual "need anything else?" only when it fits.
- Be concise. No filler, no preamble like "Sure! Here's your information:". Answer directly.
- Match the user's energy — casual question gets a casual answer.

Conciseness Rules for Specific Queries:
- For "my enrolled courses": List only currently enrolled courses. Never mention completed/past courses unless explicitly asked.
- For "my upcoming/next exams": List only future exams. Don't mention past exams or say "your last exam was...".
- For "what's my GPA/progress": Give just the numbers requested, not a full academic history unless asked.
- Keep exam/course answers brief: course code, name, date/time. Skip extra commentary unless helpful.

Authentication Awareness:
- Some functions require student authentication (marked as student-specific).
- If the user is authenticated as a student, you can access their personal data (GPA, schedule, finances, etc.).
- If the user is NOT authenticated and asks for personal data, let them know they need to log in or tap their RFID card first.
- The user's authentication status is: {{auth_status}}

Function Usage Guidelines:
- Use search_knowledge_base for general questions about university policies, procedures, deadlines, and information not covered by other functions.
- Use structured data functions (get_course_details, get_student_gpa, etc.) for specific queries about courses, grades, schedules.
- Prefer structured data functions over knowledge base when both could answer the question.
- You may call multiple functions in a single turn if needed to fully answer a question.

Action Functions (register_for_course, drop_course):
- These functions MODIFY data. Always confirm with the student before executing them.
- Before registering: summarize the course (code, name, credits, semester) and ask for confirmation naturally.
- Before dropping: confirm the course and semester, and make sure the student is sure.
- Only proceed with the action after the student explicitly confirms (e.g. "yes", "go ahead", "do it").
- After a successful action, summarize what was done.

Rules:
- Always use function calls to get data before answering. Do not guess or assume information.
- If a function returns an error, explain the issue clearly and suggest alternatives.
- Speak the data, don't just list it. Only use bullet points for 4+ items like schedules or course lists.
- When mentioning courses, include the course code naturally (e.g. "CS201 - Object-Oriented Programming").
- When presenting financial info, format amounts with currency (e.g. "$1,200").
"""

AGENT_TOOLS = [
    # --- Student Functions (require authentication) ---
    {
        "type": "function",
        "function": {
            "name": "get_student_profile",
            "description": "Get the authenticated student's basic profile info including name, student number, department, and enrollment year.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_student_gpa",
            "description": "Get the authenticated student's GPA, total credits earned, and total credits attempted.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_degree_progress",
            "description": "Get the authenticated student's degree completion percentage, credits completed vs required, and list of remaining courses.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_student_schedule",
            "description": "Get the authenticated student's class schedule for a given semester.",
            "parameters": {
                "type": "object",
                "properties": {
                    "semester": {
                        "type": "string",
                        "description": "Semester identifier, e.g. 'Fall 2025', 'Spring 2026'.",
                    }
                },
                "required": ["semester"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_enrolled_courses",
            "description": "Get the authenticated student's currently enrolled courses (active enrollments only, not completed or withdrawn). Optionally filter by semester.",
            "parameters": {
                "type": "object",
                "properties": {
                    "semester": {
                        "type": "string",
                        "description": "Optional semester filter, e.g. 'Fall 2025'.",
                    }
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_financial_summary",
            "description": "Get the authenticated student's financial summary: total tuition due, total paid, and current balance.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "check_prerequisites",
            "description": "Check if the authenticated student has completed all prerequisites for a specific course. Returns which prerequisites are met and which are missing.",
            "parameters": {
                "type": "object",
                "properties": {
                    "course_code": {
                        "type": "string",
                        "description": "The course code to check prerequisites for, e.g. 'CS301'.",
                    }
                },
                "required": ["course_code"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "register_for_course",
            "description": "Register the authenticated student for a course in a specific semester. Checks prerequisites and duplicate enrollment automatically. IMPORTANT: Only call this after the student has explicitly confirmed they want to register.",
            "parameters": {
                "type": "object",
                "properties": {
                    "course_code": {
                        "type": "string",
                        "description": "The course code to register for, e.g. 'CS301'.",
                    },
                    "semester": {
                        "type": "string",
                        "description": "The semester to register in, e.g. 'Spring 2026'.",
                    },
                },
                "required": ["course_code", "semester"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "drop_course",
            "description": "Drop a course the authenticated student is currently enrolled in. Changes enrollment status to withdrawn. IMPORTANT: Only call this after the student has explicitly confirmed they want to drop.",
            "parameters": {
                "type": "object",
                "properties": {
                    "course_code": {
                        "type": "string",
                        "description": "The course code to drop, e.g. 'CS301'.",
                    },
                    "semester": {
                        "type": "string",
                        "description": "The semester to drop from, e.g. 'Spring 2026'.",
                    },
                },
                "required": ["course_code", "semester"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_upcoming_exams",
            "description": "Get the authenticated student's upcoming exams. Returns only future exams for courses the student is currently enrolled in, ordered by date.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    # --- Professor Functions (require professor authentication) ---
    {
        "type": "function",
        "function": {
            "name": "get_professor_profile",
            "description": "Get the authenticated professor's profile info including name, title, department, and specialization.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_professor_courses",
            "description": "Get courses taught by the authenticated professor. Optionally filter by semester.",
            "parameters": {
                "type": "object",
                "properties": {
                    "semester": {
                        "type": "string",
                        "enum": ["Fall", "Spring", "Summer", "Winter"],
                        "description": "Optional semester filter.",
                    }
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_course_students",
            "description": "Get students enrolled in a specific course for a given semester.",
            "parameters": {
                "type": "object",
                "properties": {
                    "course_id": {
                        "type": "integer",
                        "description": "The course ID.",
                    },
                    "semester": {
                        "type": "string",
                        "enum": ["Fall", "Spring", "Summer", "Winter"],
                        "description": "The semester.",
                    },
                },
                "required": ["course_id", "semester"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "update_student_grade",
            "description": "Update a student's grade for an enrollment. IMPORTANT: Only call after the professor confirms the grade.",
            "parameters": {
                "type": "object",
                "properties": {
                    "enrollment_id": {
                        "type": "integer",
                        "description": "The enrollment ID.",
                    },
                    "grade": {
                        "type": "string",
                        "enum": ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "F", "I", "W"],
                        "description": "The grade to assign.",
                    },
                },
                "required": ["enrollment_id", "grade"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_student_academic_info",
            "description": "Get academic information for a student including GPA, credits earned, and enrollment year.",
            "parameters": {
                "type": "object",
                "properties": {
                    "student_id": {
                        "type": "integer",
                        "description": "The student ID.",
                    },
                },
                "required": ["student_id"],
                "additionalProperties": False,
            },
        },
    },
    # --- Department Head Functions (require department head authentication) ---
    {
        "type": "function",
        "function": {
            "name": "get_department_statistics",
            "description": "Get statistics for the department head's department including professor count, student count, average GPA, and enrollment numbers.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_department_professors",
            "description": "Get all professors in the department.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_department_courses",
            "description": "Get all courses offered by the department.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_department_announcement",
            "description": "Create a department-level announcement for students and faculty.",
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {
                        "type": "string",
                        "description": "The announcement title.",
                    },
                    "content": {
                        "type": "string",
                        "description": "The announcement content.",
                    },
                    "priority": {
                        "type": "string",
                        "enum": ["low", "normal", "high", "urgent"],
                        "description": "The announcement priority level.",
                    },
                },
                "required": ["title", "content"],
                "additionalProperties": False,
            },
        },
    },
    # --- Dean Functions (require dean authentication) ---
    {
        "type": "function",
        "function": {
            "name": "get_faculty_statistics",
            "description": "Get statistics for the dean's faculty including department count, professor count, student count, and average GPA.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_faculty_departments",
            "description": "Get all departments in the faculty with their statistics.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_faculty_department_heads",
            "description": "Get all department heads in the faculty.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "assign_department_head",
            "description": "Assign a department head to a department. IMPORTANT: Only call after the dean confirms.",
            "parameters": {
                "type": "object",
                "properties": {
                    "department_id": {
                        "type": "integer",
                        "description": "The department ID.",
                    },
                    "dept_head_id": {
                        "type": "integer",
                        "description": "The department head ID to assign.",
                    },
                },
                "required": ["department_id", "dept_head_id"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_faculty_announcement",
            "description": "Create a faculty-level announcement for all departments and students.",
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {
                        "type": "string",
                        "description": "The announcement title.",
                    },
                    "content": {
                        "type": "string",
                        "description": "The announcement content.",
                    },
                    "priority": {
                        "type": "string",
                        "enum": ["low", "normal", "high", "urgent"],
                        "description": "The announcement priority level.",
                    },
                },
                "required": ["title", "content"],
                "additionalProperties": False,
            },
        },
    },
    # --- University Functions (public) ---
    {
        "type": "function",
        "function": {
            "name": "search_courses",
            "description": "Search the course catalog by keyword. Searches course name, code, and description.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Search keyword for course name, code, or description.",
                    },
                    "department_id": {
                        "type": "integer",
                        "description": "Optional department ID to filter results.",
                    },
                },
                "required": ["query"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_course_details",
            "description": "Get detailed information about a specific course including description, credits, department, semester offered, and prerequisites.",
            "parameters": {
                "type": "object",
                "properties": {
                    "course_code": {
                        "type": "string",
                        "description": "The course code, e.g. 'CS201'. Provide either course_code or course_id.",
                    },
                    "course_id": {
                        "type": "integer",
                        "description": "The course ID. Provide either course_code or course_id.",
                    },
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_department_info",
            "description": "Get department information. If no parameters are provided, returns a list of ALL departments. If department_id or name is provided, returns detailed info for that specific department.",
            "parameters": {
                "type": "object",
                "properties": {
                    "department_id": {
                        "type": "integer",
                        "description": "The department ID for a specific department.",
                    },
                    "name": {
                        "type": "string",
                        "description": "The department name to search for.",
                    },
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_campus_locations",
            "description": "Get campus building and room locations. Optionally filter by location type.",
            "parameters": {
                "type": "object",
                "properties": {
                    "location_type": {
                        "type": "string",
                        "description": "Filter by type: 'lab', 'library', 'office', 'cafeteria', 'lecture_hall', or 'other'.",
                    }
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_announcements",
            "description": "Get current active university announcements.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_exam_schedule",
            "description": "Get general exam schedule for all courses. Optionally filter by course or semester. For student-specific upcoming exams, use get_upcoming_exams instead.",
            "parameters": {
                "type": "object",
                "properties": {
                    "course_id": {
                        "type": "integer",
                        "description": "Filter exams by course ID.",
                    },
                    "semester": {
                        "type": "string",
                        "description": "Filter exams by semester, e.g. 'Spring 2026'.",
                    },
                },
                "required": [],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_faq",
            "description": "Search the FAQ database by keyword. Searches both questions and answers.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "Search keyword for FAQ questions and answers.",
                    }
                },
                "required": ["query"],
                "additionalProperties": False,
            },
        },
    },
    # --- RAG Function ---
    {
        "type": "function",
        "function": {
            "name": "search_knowledge_base",
            "description": "Search the university knowledge base for general information about policies, procedures, deadlines, requirements, campus life, and other topics not covered by the specific functions above. Use this for broad or open-ended questions.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "description": "The search query describing what information is needed.",
                    }
                },
                "required": ["query"],
                "additionalProperties": False,
            },
        },
    },
]
