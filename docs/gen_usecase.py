#!/usr/bin/env python3
"""Generate a hand-laid use-case SVG (full control over layout, no auto-layout).

Layout:
  - System boundary in the middle holding three oval columns:
        LEFT  = Student (navy) + Professor (green) use cases
        TOP   = Universal use cases             (gold/sand = shared core)
        RIGHT = Dept. Head + Dean (clay) + Admin (steel)
  - Actors OUTSIDE the boundary:
        User (top, base of every role via generalisation)
        Student, Professor on the left   |   Dept. Head, Dean, Admin on the right
  - Generalisation drawn as a clean tree routed ABOVE the boundary (a horizontal
    bus), so inheritance lines never cross the ovals.
  - Associations are short fans from each actor to its own column.
"""

# ---- palette : same soft tints as the System Architecture diagram --------
#   (classDef fills/strokes from section 1, so the two figures match)
UNI  = ("#f3e9da", "#b8946c")   # gold/sand  - shared / universal  (like "backend")
STU  = ("#e7ecf1", "#2f3d4d")   # navy       - student             (like "frontend")
PROF = ("#e4ece6", "#3f7355")   # green      - professor           (like "database")
OVER = ("#f1e4dd", "#b06848")   # clay       - oversight (HoD/Dean) (like "external")
ADM  = ("#eef1f4", "#4d6b80")   # steel      - admin                (like "client")
GROUPS = {"uni": UNI, "stu": STU, "prof": PROF, "over": OVER, "adm": ADM}
NAVY = "#1f2a38"
ASSOC = "#4a5568"
RX, RY = 84, 22
PITCH, SUBGAP = 58, 30          # row pitch + extra gap between sub-groups

# ---- boundary ------------------------------------------------------------
BX1, BX2 = 300, 1180
BY1 = 150

# ---- universal band (placed by hand, centred at the top) -----------------
TOPY = 262
UC = {
    "login":  ("Sign in",               470, TOPY,     "uni"),
    "ai":     ("Use AI assistant",      655, TOPY,     "uni"),
    "sched":  ("View schedule",         840, TOPY,     "uni"),
    "acc":    ("Manage account",       1015, TOPY,     "uni"),
    "voice":  ("Voice chat",            470, TOPY + 98,  "uni"),
    "rag":    ("Search knowledge base", 655, TOPY + 100, "uni"),
}

# ---- side columns : (id, label, group, owner) ----------------------------
COL_TOP = 440
LEFT_COL = [
    ("courses", "View courses",            "stu",  "student"),
    ("reg",     "Register for courses",    "stu",  "student"),
    ("elig",    "Check eligibility",       "stu",  "student"),
    ("prog",    "Track degree progress",   "stu",  "student"),
    ("trans",   "View transcript",         "stu",  "student"),
    ("sexam",   "View exam schedule",      "stu",  "student"),
    ("satt",    "View attendance",         "stu",  "student"),
    ("smat",    "Access course materials", "stu",  "student"),
    ("fees",    "View fees & tuition",     "stu",  "student"),
    ("pdash",   "View dashboard",          "prof", "prof"),
    ("pcourse", "View courses & roster",   "prof", "prof"),
    ("patt",    "Take attendance",         "prof", "prof"),
    ("pexam",   "Manage exams",            "prof", "prof"),
    ("pgrade",  "Enter grades",            "prof", "prof"),
    ("pmat",    "Upload materials",        "prof", "prof"),
    ("pann",    "Post announcement",       "prof", "prof"),
]
RIGHT_COL = [
    # Department Head
    ("hdash",   "View dashboard",          "over", "hod"),
    ("hstud",   "Oversee students",        "over", "hod"),
    ("hprof",   "Oversee professors",      "over", "hod"),
    ("hcourse", "View dept. courses",      "over", "hod"),
    ("hexam",   "Review dept. exams",      "over", "hod"),
    ("hann",    "Post dept. announcement", "over", "hod"),
    # Dean
    ("ddash",   "View dashboard",          "over", "dean"),
    ("ddept",   "Manage departments",      "over", "dean"),
    ("dheads",  "Manage dept. heads",      "over", "dean"),
    ("dstud",   "Oversee students",        "over", "dean"),
    ("dexam",   "Review faculty exams",    "over", "dean"),
    ("dann",    "Post faculty announce.",  "over", "dean"),
    # Admin
    ("adash",   "View dashboard",          "adm",  "admin"),
    ("ausers",  "Manage users",            "adm",  "admin"),
    ("acourses","Manage courses",          "adm",  "admin"),
    ("asec",    "Manage course sections",  "adm",  "admin"),
    ("asem",    "Manage semesters",        "adm",  "admin"),
    ("asched",  "Manage schedules",        "adm",  "admin"),
    ("aplans",  "Manage degree plans",     "adm",  "admin"),
    ("aann",    "Manage announcements",    "adm",  "admin"),
    ("afaq",    "Manage FAQs",             "adm",  "admin"),
    ("adocs",   "Manage documents",        "adm",  "admin"),
    ("aanal",   "View analytics",          "adm",  "admin"),
]

def lay_column(col, x):
    """Place a column top-to-bottom; insert SUBGAP when the owner changes."""
    y = COL_TOP
    prev = None
    for ucid, label, grp, owner in col:
        if prev is not None and owner != prev:
            y += SUBGAP
        UC[ucid] = (label, x, y, grp)
        prev = owner
        y += PITCH

lay_column(LEFT_COL, 395)
lay_column(RIGHT_COL, 1085)

# ---- associations : actor -> [uc ids] ------------------------------------
ASSOCS = {
    "user":   ["login", "ai", "sched", "acc"],
    "student":["courses","reg","prog","trans","sexam","satt","smat","fees"],
    "prof":   ["pdash","pcourse","patt","pexam","pgrade","pmat","pann"],
    "hod":    ["hdash","hstud","hprof","hcourse","hexam","hann"],
    "dean":   ["ddash","ddept","dheads","dstud","dexam","dann"],
    "admin":  ["adash","ausers","acourses","asec","asem","asched","aplans","aann","afaq","adocs","aanal"],
}

# ---- actors : centred vertically on the ovals they own -------------------
def owner_center(ids):
    ys = [UC[i][2] for i in ids]
    return (min(ys) + max(ys)) / 2

ACTORS = {
    "user":   ("User",             740,  96,                         "top"),
    "student":("Student",          158, owner_center(ASSOCS["student"]), "left"),
    "prof":   ("Professor",        158, owner_center(ASSOCS["prof"]),    "left"),
    "hod":    ("Department Head", 1332, owner_center(ASSOCS["hod"]),     "right"),
    "dean":   ("Dean",           1332, owner_center(ASSOCS["dean"]),    "right"),
    "admin":  ("Admin",          1332, owner_center(ASSOCS["admin"]),   "right"),
}

# ---- generalisation : child actor -> riser x (routed over the top) --------
GEN = {"student":158, "prof":123, "hod":1332, "dean":1374, "admin":1416}
BUS_Y = 42
DROP_X = 740

# ---- include / extend ----------------------------------------------------
# announcements are posted THROUGH the AI chat -> each extends "Use AI assistant".
# Professor, Dept. Head, Dean and Admin can all do this.
AI_EXT_RIGHT = ["hann", "dann", "aann"]   # right-column ovals -> AI from bottom-right
AI_EXT_LEFT  = ["pann"]                    # professor (left column) -> AI from below

# ---- boundary bottom = lowest oval + padding -----------------------------
BY2 = max(v[2] for v in UC.values()) + RY + 40

# =========================================================================
out = []
def add(s): out.append(s)

W = 1500
H = BY2 + 70
add(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
    f'viewBox="0 0 {W} {H}" font-family="Segoe UI, Roboto, Arial, sans-serif">')
add('<defs>')
add('<marker id="tri" markerWidth="16" markerHeight="14" refX="14" refY="7" '
    'orient="auto" markerUnits="userSpaceOnUse">'
    f'<path d="M1,1 L15,7 L1,13 Z" fill="#ffffff" stroke="{NAVY}" stroke-width="1.3"/></marker>')
add('<marker id="vee" markerWidth="13" markerHeight="11" refX="10" refY="5.5" '
    'orient="auto" markerUnits="userSpaceOnUse">'
    f'<path d="M1,1 L11,5.5 L1,10" fill="none" stroke="{NAVY}" stroke-width="1.3"/></marker>')
add('</defs>')
add(f'<rect width="{W}" height="{H}" fill="#ffffff"/>')

# boundary + title (top-left, clear of the arrows)
add(f'<rect x="{BX1}" y="{BY1}" width="{BX2-BX1}" height="{BY2-BY1}" rx="18" '
    f'fill="#fbfcfd" stroke="#b8946c" stroke-width="2"/>')
add(f'<text x="{BX1+28}" y="{BY1+34}" text-anchor="start" '
    f'font-size="18" font-weight="700" fill="{NAVY}">Smart University Assistant</text>')

# ---- generalisation tree (drawn first, under everything) -----------------
add(f'<line x1="{GEN["prof"]}" y1="{BUS_Y}" x2="{GEN["admin"]}" y2="{BUS_Y}" '
    f'stroke="{NAVY}" stroke-width="1.3"/>')
for child, rx in GEN.items():
    _, cx, cy, _ = ACTORS[child]
    htop = cy - 25
    add(f'<path d="M{cx},{htop} L{rx},{htop} L{rx},{BUS_Y}" '
        f'fill="none" stroke="{NAVY}" stroke-width="1.3"/>')
add(f'<line x1="{DROP_X}" y1="{BUS_Y}" x2="{DROP_X}" y2="{ACTORS["user"][2]-26}" '
    f'stroke="{NAVY}" stroke-width="1.3" marker-end="url(#tri)"/>')

# ---- associations --------------------------------------------------------
def anchor_to(actor, ucid):
    _, ax, ay, side = ACTORS[actor]
    label, ux, uy, _ = UC[ucid]
    if side == "top":
        return (ax, ay + 24, ux, uy - RY)
    if side == "left":
        return (ax + 18, ay - 12, ux - RX, uy)
    return (ax - 18, ay - 12, ux + RX, uy)

for actor, ids in ASSOCS.items():
    for ucid in ids:
        x1, y1, x2, y2 = anchor_to(actor, ucid)
        add(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{ASSOC}" stroke-width="1"/>')

# ---- include / extend ----------------------------------------------------
def esc(s): return s.replace("&", "&amp;")
DASH = "stroke-dasharray=\"6 4\""
_, aix, aiy, _ = UC["ai"]

# AI «include» Search knowledge base — clean vertical line straight down, isolated
_, rgx, rgy, _ = UC["rag"]
add(f'<line x1="{aix}" y1="{aiy+RY}" x2="{rgx}" y2="{rgy-RY}" '
    f'stroke="{NAVY}" stroke-width="1.1" {DASH} marker-end="url(#vee)"/>')
add(f'<text x="{aix+14}" y="{(aiy+RY+rgy-RY)/2+4}" font-size="11" fill="{NAVY}">«include»</text>')

# Voice chat «extend» AI — enters AI bottom-LEFT; label sits ON the arrow
_, vx, vy, _ = UC["voice"]
vlx1, vly1, vlx2, vly2 = vx + 52, vy - RY + 5, aix - 42, aiy + RY - 2
add(f'<line x1="{vlx1}" y1="{vly1}" x2="{vlx2}" y2="{vly2}" '
    f'stroke="{NAVY}" stroke-width="1.1" {DASH} marker-end="url(#vee)"/>')
add(f'<text x="{(vlx1+vlx2)//2}" y="{(vly1+vly2)//2-8}" text-anchor="middle" '
    f'font-size="11" fill="{NAVY}">«extend»</text>')

# Register «include» Check eligibility — tight side arc, label right next to it
_, gx, gy, _ = UC["reg"]
_, ex, ey, _ = UC["elig"]
cx_ = gx + RX + 56
add(f'<path d="M{gx+RX-6},{gy+8} Q{cx_},{(gy+ey)/2} {ex+RX-6},{ey-8}" '
    f'fill="none" stroke="{NAVY}" stroke-width="1.1" {DASH} marker-end="url(#vee)"/>')
add(f'<text x="{gx+RX+30}" y="{(gy+ey)/2+4}" font-size="11" fill="{NAVY}">«include»</text>')

# Announcement use cases «extend» AI : managers from the right, professor from below.
# All converge on AI's bottom-right, kept clear of the vertical "include" line.
for src in AI_EXT_RIGHT:                     # enter AI's RIGHT edge -> clear of "Search knowledge base"
    _, sx, sy, _ = UC[src]
    add(f'<line x1="{sx-RX}" y1="{sy}" x2="{aix+RX-4}" y2="{aiy+2}" '
        f'stroke="{NAVY}" stroke-width="1.1" {DASH} marker-end="url(#vee)"/>')
    add(f'<text x="{sx-RX-8}" y="{sy-7}" text-anchor="end" font-size="10.5" fill="{NAVY}">«extend»</text>')
for src in AI_EXT_LEFT:                      # professor -> enter AI's LEFT edge
    _, sx, sy, _ = UC[src]
    add(f'<line x1="{sx+RX}" y1="{sy}" x2="{aix-RX+6}" y2="{aiy+2}" '
        f'stroke="{NAVY}" stroke-width="1.1" {DASH} marker-end="url(#vee)"/>')
    add(f'<text x="{sx+RX+8}" y="{sy-7}" text-anchor="start" font-size="10.5" fill="{NAVY}">«extend»</text>')

# ---- use-case ovals ------------------------------------------------------
for ucid, (label, cx, cy, grp) in UC.items():
    fill, stroke = GROUPS[grp]
    add(f'<ellipse cx="{cx}" cy="{cy}" rx="{RX}" ry="{RY}" fill="{fill}" '
        f'stroke="{stroke}" stroke-width="1.4"/>')
    add(f'<text x="{cx}" y="{cy+4}" text-anchor="middle" font-size="11" fill="{NAVY}">{esc(label)}</text>')

# ---- actors (stick figures) ----------------------------------------------
def stickman(cx, cy, label):
    head_cy = cy - 16
    return "".join([
        f'<circle cx="{cx}" cy="{head_cy}" r="9" fill="#eef1f4" stroke="{NAVY}" stroke-width="1.6"/>',
        f'<line x1="{cx}" y1="{head_cy+9}" x2="{cx}" y2="{cy+10}" stroke="{NAVY}" stroke-width="1.6"/>',
        f'<line x1="{cx-12}" y1="{cy-2}" x2="{cx+12}" y2="{cy-2}" stroke="{NAVY}" stroke-width="1.6"/>',
        f'<line x1="{cx}" y1="{cy+10}" x2="{cx-10}" y2="{cy+26}" stroke="{NAVY}" stroke-width="1.6"/>',
        f'<line x1="{cx}" y1="{cy+10}" x2="{cx+10}" y2="{cy+26}" stroke="{NAVY}" stroke-width="1.6"/>',
        f'<text x="{cx}" y="{cy+42}" text-anchor="middle" font-size="12.5" font-weight="700" fill="{NAVY}">{esc(label)}</text>',
    ])

for name, (label, cx, cy, side) in ACTORS.items():
    add(stickman(cx, cy, label))

add('</svg>')
with open("docs/use-case-diagram.svg", "w", encoding="utf-8") as f:
    f.write("\n".join(out))
print("wrote docs/use-case-diagram.svg  (boundary", BY1, "->", BY2, ")")
