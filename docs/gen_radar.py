#!/usr/bin/env python3
"""Sample Student Competency fingerprint -> radar/spider chart (report figure).

Two series per the model in PROJECT_TECHNICAL_REFERENCE.md section 8.1:
  - Proficiency  : how GOOD the student is in each domain (grade-weighted)
  - Exposure     : how MUCH they have studied each domain (normalized)
Both 0..1 across the 7 fixed skill domains.
"""
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

NAVY, GOLD, GREEN = "#2f3d4d", "#b8946c", "#3f7355"

domains = [
    "Software\nEngineering", "AI / ML", "Systems\nArchitecture",
    "Networks &\nSecurity", "Data &\nAlgorithms", "Math &\nTheory",
    "Engineering\nCore",
]
proficiency = [0.78, 0.90, 0.62, 0.55, 0.82, 0.70, 0.66]   # how good
exposure    = [0.70, 0.85, 0.50, 0.40, 0.75, 0.90, 0.95]   # how much studied

N = len(domains)
angles = np.linspace(0, 2 * np.pi, N, endpoint=False).tolist()
angles += angles[:1]

def close(v):
    return v + v[:1]

fig = plt.figure(figsize=(8.2, 8.2), dpi=200)
ax = plt.subplot(111, polar=True)
ax.set_theta_offset(np.pi / 2)        # first axis at top
ax.set_theta_direction(-1)            # clockwise

# rings / grid
ax.set_ylim(0, 1)
ax.set_yticks([0.2, 0.4, 0.6, 0.8, 1.0])
ax.set_yticklabels(["0.2", "0.4", "0.6", "0.8", "1.0"], color="#90A4AE", fontsize=9)
ax.set_rlabel_position(90)
ax.grid(color="#d9dee3", linewidth=1)
ax.spines["polar"].set_color("#d9dee3")

# axis labels
ax.set_xticks(angles[:-1])
ax.set_xticklabels(domains, fontsize=11, color=NAVY)
ax.tick_params(pad=14)

# Exposure (how much) — navy dashed outline
ax.plot(angles, close(exposure), color=NAVY, linewidth=1.6, linestyle=(0, (5, 3)),
        label="Exposure (how much studied)")
# Proficiency (how good) — gold filled
ax.plot(angles, close(proficiency), color=GOLD, linewidth=2.4,
        label="Proficiency (how good)")
ax.fill(angles, close(proficiency), color=GOLD, alpha=0.25)

# mark the specialization (highest proficiency) with a star on the vertex
top = int(np.argmax(proficiency))
ax.plot([angles[top]], [proficiency[top]], marker="*", color=GREEN,
        markersize=20, markeredgecolor="white", markeredgewidth=0.8, zorder=6,
        linestyle="None", label="Specialization: AI / ML")

ax.set_title("Student Competency Fingerprint — sample",
             fontsize=15, fontweight="bold", color=NAVY, pad=46)
ax.legend(loc="lower center", bbox_to_anchor=(0.5, -0.17), frameon=False,
          ncol=3, fontsize=9.5, labelcolor=NAVY)

plt.tight_layout()
plt.savefig("docs/competency-radar.png", bbox_inches="tight", facecolor="white")
print("wrote docs/competency-radar.png")
