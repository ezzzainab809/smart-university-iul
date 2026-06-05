import {
  Cog,
  Palette,
  Plane,
  Scale,
  Briefcase,
  Languages as LanguagesIcon,
  HeartPulse,
  Globe,
  Landmark,
} from 'lucide-react'

export type Faculty = {
  slug: string
  name: string
  icon: typeof Cog
  eyebrow: string
  tagline: string
  overview: string[]
  departments: string[]
  degrees: ('Bachelor' | 'Master' | 'PhD')[]
  careers: string[]
  stats: { value: string; label: string }[]
}

// Ordered to match the landing-page grid (01–09).
export const FACULTIES: Faculty[] = [
  {
    slug: 'engineering',
    name: 'Engineering',
    icon: Cog,
    eyebrow: 'Faculty of Engineering',
    tagline: 'Designing the infrastructure, systems and technologies of tomorrow.',
    overview: [
      'The Faculty of Engineering trains a new generation of engineers equipped to solve real-world challenges across civil, electrical, mechanical and computer disciplines. Our curriculum blends rigorous theory with hands-on laboratory and project work.',
      'Students work in modern labs and design studios, collaborate on capstone projects with industry partners, and graduate ready to contribute to Lebanon’s reconstruction, energy transition and digital economy.',
    ],
    departments: [
      'Civil & Environmental Engineering',
      'Electrical & Electronics Engineering',
      'Mechanical Engineering',
      'Computer & Communications Engineering',
      'Biomedical Engineering',
    ],
    degrees: ['Bachelor', 'Master', 'PhD'],
    careers: [
      'Structural & Site Engineer',
      'Power & Energy Systems Engineer',
      'Software & Embedded Systems Engineer',
      'Project & Construction Manager',
      'R&D and Academia',
    ],
    stats: [
      { value: '5', label: 'Departments' },
      { value: '12+', label: 'Research Labs' },
      { value: 'LMD', label: 'Degree System' },
    ],
  },
  {
    slug: 'sciences-arts',
    name: 'Sciences & Arts',
    icon: Palette,
    eyebrow: 'Faculty of Sciences & Arts',
    tagline: 'Where fundamental science meets creativity and design.',
    overview: [
      'The Faculty of Sciences & Arts spans the natural and computational sciences alongside the fine and applied arts, giving students a uniquely interdisciplinary foundation.',
      'From mathematics and physics to graphic design and multimedia, our programs cultivate both analytical rigour and creative expression — preparing graduates for an economy that increasingly rewards both.',
    ],
    departments: [
      'Mathematics & Statistics',
      'Physics & Chemistry',
      'Computer Science',
      'Graphic Design & Multimedia',
      'Fine Arts',
    ],
    degrees: ['Bachelor', 'Master', 'PhD'],
    careers: [
      'Data Scientist & Analyst',
      'Software Developer',
      'Graphic & UX Designer',
      'Laboratory Researcher',
      'Educator',
    ],
    stats: [
      { value: '5', label: 'Departments' },
      { value: 'STEM + Arts', label: 'Focus' },
      { value: 'LMD', label: 'Degree System' },
    ],
  },
  {
    slug: 'tourism-sciences',
    name: 'Tourism Sciences',
    icon: Plane,
    eyebrow: 'Faculty of Tourism Sciences',
    tagline: 'Hospitality, travel and destination management for a global industry.',
    overview: [
      'The Faculty of Tourism Sciences prepares students for leadership in one of the world’s largest service industries — from hotel and resort management to travel, events and culinary arts.',
      'Through internships, field training and partnerships with hospitality groups, students gain the practical experience and intercultural fluency that the tourism sector demands.',
    ],
    departments: [
      'Hotel & Hospitality Management',
      'Travel & Tourism Management',
      'Event & Conference Management',
      'Culinary Arts',
    ],
    degrees: ['Bachelor', 'Master'],
    careers: [
      'Hotel & Resort Manager',
      'Travel & Tour Operator',
      'Event & MICE Planner',
      'Hospitality Consultant',
      'Restaurant & F&B Manager',
    ],
    stats: [
      { value: '4', label: 'Departments' },
      { value: '75+', label: 'Industry Partners' },
      { value: 'LMD', label: 'Degree System' },
    ],
  },
  {
    slug: 'law',
    name: 'Law',
    icon: Scale,
    eyebrow: 'Faculty of Law',
    tagline: 'Justice, rights and the rule of law in a changing region.',
    overview: [
      'The Faculty of Law offers a comprehensive legal education grounded in Lebanese, comparative and international law, with strong attention to ethics and advocacy.',
      'Moot courts, legal clinics and seminars with practising jurists give students the reasoning, research and courtroom skills to serve clients, institutions and the public interest.',
    ],
    departments: [
      'Private Law',
      'Public Law',
      'International & Comparative Law',
      'Criminal Law & Criminology',
    ],
    degrees: ['Bachelor', 'Master', 'PhD'],
    careers: [
      'Attorney & Legal Counsel',
      'Judge & Magistrate',
      'Corporate & Compliance Advisor',
      'Human Rights Advocate',
      'Notary & Legal Consultant',
    ],
    stats: [
      { value: '4', label: 'Departments' },
      { value: 'Moot', label: 'Court Program' },
      { value: 'LMD', label: 'Degree System' },
    ],
  },
  {
    slug: 'economics-business',
    name: 'Economics & Business',
    icon: Briefcase,
    eyebrow: 'Faculty of Economics & Business Administration',
    tagline: 'Building leaders for finance, management and entrepreneurship.',
    overview: [
      'The Faculty of Economics & Business Administration develops analytical, managerial and entrepreneurial talent across accounting, finance, marketing and management.',
      'Case studies, business simulations and links with the private sector ensure graduates can lead organisations, launch ventures and navigate global markets with confidence.',
    ],
    departments: [
      'Accounting & Auditing',
      'Banking & Finance',
      'Management & Marketing',
      'Economics',
      'Management Information Systems',
    ],
    degrees: ['Bachelor', 'Master', 'PhD'],
    careers: [
      'Financial Analyst & Banker',
      'Accountant & Auditor',
      'Marketing & Brand Manager',
      'Entrepreneur & Founder',
      'Economist & Consultant',
    ],
    stats: [
      { value: '5', label: 'Departments' },
      { value: 'MBA', label: 'Graduate Track' },
      { value: 'LMD', label: 'Degree System' },
    ],
  },
  {
    slug: 'letters-human-sciences',
    name: 'Letters & Human Sciences',
    icon: LanguagesIcon,
    eyebrow: 'Faculty of Letters & Human Sciences',
    tagline: 'Languages, history and the study of human society.',
    overview: [
      'The Faculty of Letters & Human Sciences explores the languages, literatures, histories and social structures that shape human culture — in Arabic, English, French and beyond.',
      'Our programs sharpen critical thinking, research and communication, preparing graduates for careers in education, media, translation, heritage and public life.',
    ],
    departments: [
      'Arabic Language & Literature',
      'English Language & Literature',
      'French Language & Literature',
      'History & Geography',
      'Sociology & Psychology',
    ],
    degrees: ['Bachelor', 'Master', 'PhD'],
    careers: [
      'Teacher & Lecturer',
      'Translator & Interpreter',
      'Journalist & Editor',
      'Social Researcher',
      'Cultural & Heritage Officer',
    ],
    stats: [
      { value: '5', label: 'Departments' },
      { value: '3', label: 'Languages' },
      { value: 'LMD', label: 'Degree System' },
    ],
  },
  {
    slug: 'public-health',
    name: 'Public Health',
    icon: HeartPulse,
    eyebrow: 'Faculty of Public Health',
    tagline: 'Advancing community health, care and well-being.',
    overview: [
      'The Faculty of Public Health prepares health professionals across nursing, nutrition, laboratory sciences and health management to improve outcomes for individuals and communities.',
      'Clinical placements in partner hospitals and field projects in communities give students the competence and compassion that modern healthcare requires.',
    ],
    departments: [
      'Nursing',
      'Nutrition & Dietetics',
      'Medical Laboratory Sciences',
      'Physiotherapy',
      'Health Services Administration',
    ],
    degrees: ['Bachelor', 'Master'],
    careers: [
      'Registered Nurse',
      'Clinical Dietitian',
      'Laboratory Technologist',
      'Physiotherapist',
      'Health Services Manager',
    ],
    stats: [
      { value: '5', label: 'Departments' },
      { value: 'Clinical', label: 'Placements' },
      { value: 'LMD', label: 'Degree System' },
    ],
  },
  {
    slug: 'political-diplomatic-sciences',
    name: 'Political & Diplomatic Sciences',
    icon: Globe,
    eyebrow: 'Faculty of Political & Diplomatic Sciences',
    tagline: 'Governance, diplomacy and international affairs.',
    overview: [
      'The Faculty of Political & Diplomatic Sciences examines political systems, international relations and public administration, with a focus on the Middle East and the wider world.',
      'Through simulations, policy workshops and language training, students develop the analytical and negotiation skills needed for careers in diplomacy, government and global organisations.',
    ],
    departments: [
      'Political Science',
      'International Relations & Diplomacy',
      'Public Administration',
      'Strategic & Security Studies',
    ],
    degrees: ['Bachelor', 'Master', 'PhD'],
    careers: [
      'Diplomat & Foreign Service Officer',
      'Policy & Political Analyst',
      'Public Administrator',
      'International Organisation Officer',
      'Journalist & Commentator',
    ],
    stats: [
      { value: '4', label: 'Departments' },
      { value: 'Model UN', label: 'Program' },
      { value: 'LMD', label: 'Degree System' },
    ],
  },
  {
    slug: 'islamic-studies',
    name: 'Islamic Studies',
    icon: Landmark,
    eyebrow: 'Faculty of Islamic Studies',
    tagline: 'Scholarship rooted in tradition, open to the contemporary world.',
    overview: [
      'The Faculty of Islamic Studies offers rigorous training in jurisprudence, Qur’anic and Hadith sciences, theology and Islamic history within a framework of academic excellence and openness.',
      'Graduates are prepared to serve as scholars, educators and guides — bridging classical knowledge with the questions and needs of modern society.',
    ],
    departments: [
      'Jurisprudence (Fiqh) & Its Principles',
      'Qur’anic & Hadith Sciences',
      'Theology & Islamic Philosophy',
      'Islamic History & Civilisation',
    ],
    degrees: ['Bachelor', 'Master', 'PhD'],
    careers: [
      'Scholar & Researcher',
      'Religious Educator',
      'Community & Spiritual Guide',
      'Islamic Heritage Specialist',
      'Author & Lecturer',
    ],
    stats: [
      { value: '4', label: 'Departments' },
      { value: 'Since 1996', label: 'Founding Faculty' },
      { value: 'LMD', label: 'Degree System' },
    ],
  },
]

export const getFacultyBySlug = (slug?: string): Faculty | undefined =>
  FACULTIES.find((f) => f.slug === slug)
