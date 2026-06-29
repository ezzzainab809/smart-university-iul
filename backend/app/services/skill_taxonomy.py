"""Canonical skill taxonomy for the Student Competency Model (Enhancement #2).

A *fixed* taxonomy is what makes skill fingerprints comparable across students:
every course is tagged with skills drawn from this list (never free-form), so
the per-student aggregation is well-defined and a "specialization" is simply a
domain in this map.

Domains double as the specialization tracks the recommender ranks. Each skill
carries a small keyword set used by the heuristic fallback extractor (when the
LLM-generated artifact is absent) and to align department career text to a
domain.
"""

from __future__ import annotations

# domain key -> (human label, {skill: [keywords]})
SKILL_TAXONOMY: dict[str, dict] = {
    "software_engineering": {
        "label": "Software Engineering",
        "skills": {
            "programming": ["program", "coding", "python", "java", "c++", "implementation"],
            "object-oriented-design": ["object-oriented", "oop", "classes", "inheritance"],
            "software-design": ["software design", "design pattern", "architecture", "modular"],
            "web-development": ["web", "frontend", "backend", "http", "api", "full-stack"],
            "testing": ["testing", "unit test", "debugging", "quality assurance"],
            "software-engineering-process": ["software engineering", "agile", "lifecycle", "requirements"],
        },
    },
    "ai_ml": {
        "label": "Artificial Intelligence & Machine Learning",
        "skills": {
            "machine-learning": ["machine learning", "supervised", "regression", "classification", "model"],
            "deep-learning": ["deep learning", "neural network", "cnn", "rnn", "tensor"],
            "data-science": ["data science", "data analysis", "feature", "dataset", "analytics"],
            "nlp": ["natural language", "nlp", "text mining", "language model"],
            "artificial-intelligence": ["artificial intelligence", "ai", "search", "reasoning", "agent"],
        },
    },
    "systems_architecture": {
        "label": "Systems & Computer Architecture",
        "skills": {
            "digital-logic": ["digital logic", "boolean", "logic gate", "circuit"],
            "computer-architecture": ["architecture", "cpu", "instruction set", "memory hierarchy", "pipeline"],
            "operating-systems": ["operating system", "process", "scheduling", "memory management", "file system"],
            "embedded-systems": ["embedded", "microcontroller", "firmware", "real-time", "iot"],
            "concurrency": ["concurrency", "parallel", "thread", "synchronization"],
        },
    },
    "networks_security": {
        "label": "Networks & Security",
        "skills": {
            "networking": ["network", "tcp", "ip", "routing", "protocol", "osi"],
            "cybersecurity": ["security", "cyber", "vulnerability", "attack", "defense", "ethical hacking"],
            "cryptography": ["cryptography", "encryption", "cipher", "hashing", "key"],
            "distributed-systems": ["distributed", "cloud", "consensus", "replication"],
        },
    },
    "data": {
        "label": "Data & Algorithms",
        "skills": {
            "data-structures": ["data structure", "array", "linked list", "tree", "graph", "stack", "queue"],
            "algorithms": ["algorithm", "sorting", "searching", "complexity", "dynamic programming"],
            "databases": ["database", "sql", "relational", "query", "normalization", "nosql"],
            "data-modeling": ["data model", "entity", "schema", "er diagram"],
        },
    },
    "math_theory": {
        "label": "Mathematics & Theory",
        "skills": {
            "calculus": ["calculus", "derivative", "integral", "differential"],
            "linear-algebra": ["linear algebra", "matrix", "vector", "eigen"],
            "discrete-math": ["discrete", "logic", "set theory", "combinatorics", "proof"],
            "probability-statistics": ["probability", "statistics", "random", "distribution", "stochastic"],
            "signals-systems": ["signal", "fourier", "transform", "filter", "spectrum"],
            "theory-of-computation": ["automata", "turing", "computability", "formal language"],
        },
    },
    "engineering_core": {
        "label": "Engineering Core",
        "skills": {
            "circuits-electronics": ["circuit", "electronics", "transistor", "analog", "voltage", "current"],
            "control-systems": ["control", "feedback", "stability", "controller"],
            "thermodynamics-mechanics": ["thermodynamics", "mechanics", "fluid", "dynamics", "materials"],
            "power-systems": ["power", "grid", "energy", "electrical machine"],
        },
    },
}

# --- derived lookups -------------------------------------------------------
DOMAIN_LABELS: dict[str, str] = {k: v["label"] for k, v in SKILL_TAXONOMY.items()}

SKILL_TO_DOMAIN: dict[str, str] = {
    skill: domain
    for domain, cfg in SKILL_TAXONOMY.items()
    for skill in cfg["skills"]
}

ALL_SKILLS: list[str] = list(SKILL_TO_DOMAIN.keys())

SKILL_KEYWORDS: dict[str, list[str]] = {
    skill: kws
    for cfg in SKILL_TAXONOMY.values()
    for skill, kws in cfg["skills"].items()
}


def heuristic_skills_for(name: str, description: str | None) -> dict[str, float]:
    """Keyword-match fallback: tag a course with skills whose keywords appear in
    its name/description. Used only when the LLM-extracted artifact is missing,
    so the competency model still degrades gracefully offline."""
    text = f"{name} {description or ''}".lower()
    hits: dict[str, float] = {}
    for skill, keywords in SKILL_KEYWORDS.items():
        for kw in keywords:
            if kw in text:
                # Name matches are stronger evidence than description matches.
                hits[skill] = 1.0 if kw in name.lower() else max(hits.get(skill, 0.0), 0.7)
                break
    return hits
