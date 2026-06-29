"""Fixed skill/competency taxonomy and the course -> domain weight map.

A *fixed* taxonomy keeps competency fingerprints comparable across students and
makes a "specialization" simply the strongest domain. The course -> domain
weights are hand-authored from the course catalogue (reproducible, requires no
LLM at request time). Weights for each course sum to ~1.0.
"""

# Ordered domains (key, human label). Order is also the radar-axis order.
DOMAINS: list[tuple[str, str]] = [
    ("software_engineering", "Software Engineering"),
    ("ai_ml", "AI / ML"),
    ("systems_architecture", "Systems Architecture"),
    ("networks_security", "Networks & Security"),
    ("data", "Data & Algorithms"),
    ("math_theory", "Math & Theory"),
    ("engineering_core", "Engineering Core"),
]
DOMAIN_LABELS: dict[str, str] = {k: v for k, v in DOMAINS}
DOMAIN_KEYS: list[str] = [k for k, _ in DOMAINS]

# course code -> {domain_key: weight}
COURSE_DOMAIN_WEIGHTS: dict[str, dict[str, float]] = {
    "CCE200": {"systems_architecture": 0.7, "engineering_core": 0.3},   # Digital Logic
    "CCE210": {"data": 0.8, "software_engineering": 0.2},               # Data Structures
    "CCE220": {"systems_architecture": 1.0},                            # Computer Arch
    "CCE230": {"systems_architecture": 0.6, "software_engineering": 0.4},  # OS
    "CCE240": {"data": 0.6, "software_engineering": 0.4},               # Databases
    "CCE250": {"networks_security": 1.0},                              # Networks
    "CCE260": {"software_engineering": 1.0},                           # Software Eng
    "CCE270": {"ai_ml": 0.7, "data": 0.3},                            # AI
    "CCE280": {"software_engineering": 1.0},                           # Web Dev
    "CCE290": {"systems_architecture": 0.6, "engineering_core": 0.4},  # Embedded
    "CCE300": {"ai_ml": 1.0},                                          # Machine Learning
    "CCE310": {"networks_security": 1.0},                             # Cybersecurity
    "CCE400": {"software_engineering": 0.7, "engineering_core": 0.3},  # FYP I
    "CCE410": {"software_engineering": 0.7, "engineering_core": 0.3},  # FYP II
    "CS101": {"software_engineering": 0.5, "data": 0.5},               # Intro Programming
    "CS201": {"software_engineering": 1.0},                           # OOP
    "CS301": {"data": 0.6, "math_theory": 0.4},                       # Algorithms
    "MATH201": {"math_theory": 1.0},                                  # Calculus I
    "MATH202": {"math_theory": 1.0},                                  # Calculus II
    "PHYS201": {"engineering_core": 1.0},                             # Physics I
}

# Example careers per domain (used for the "career alignment" hint).
CAREERS_BY_DOMAIN: dict[str, list[str]] = {
    "software_engineering": ["Software Engineer", "Full-Stack Developer", "DevOps Engineer"],
    "ai_ml": ["Machine Learning Engineer", "Data Scientist", "AI Researcher"],
    "systems_architecture": ["Systems Engineer", "Embedded Engineer", "Hardware Designer"],
    "networks_security": ["Network Engineer", "Security Analyst", "Penetration Tester"],
    "data": ["Data Engineer", "Backend Engineer", "Database Administrator"],
    "math_theory": ["Algorithms Specialist", "Quantitative Analyst", "Researcher"],
    "engineering_core": ["R&D Engineer", "Hardware Engineer", "Technical Consultant"],
}
