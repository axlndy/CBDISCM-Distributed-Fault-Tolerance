"""
Generates db/seed.sql: the sample data for the enrollment system.

  python db/tools/generate_seed.py

Run it again after changing anything below, then reset the database:
  docker compose down -v
  docker compose up -d --build

The output is always the same (fixed random seed), so everyone gets the same data.

What it makes:
  - 3 terms: AY 2025-2026 T2 and T3 (past), AY 2026-2027 T1 (current)
  - 10 faculty  (ID = start year + 4 digits, e.g. 20150388)
  - 50 students (ID = 123xxxxx to 126xxxxx, the first 3 digits are the batch)
  - 20 current sections: 10 GE/LCC/PE (days, times and rooms from the
    T1 AY 26-27 LCSG consolidated course offerings) + 10 CCS
  - Past sections with grades, so My grades has history
  - Enrollments with no time conflicts; enrolled_count = real number of enrollments
  - For the demo: one FULL section (CSADPRG), two ALMOST FULL sections with one
    seat left (CCPROG3, CSARCH2), and one CLOSED section (STSWENG)
Faculty and student names are made up.
"""
import random
from pathlib import Path

random.seed(2026)  # same output every time

OUT = Path(__file__).resolve().parent.parent / "seed.sql"

# ---------------------------------------------------------------- terms
TERMS = [  # id, start_year, term_number, is_current
    (1, 2025, 2, False),
    (2, 2025, 3, False),
    (3, 2026, 1, True),
]
CURRENT = 3

# ---------------------------------------------------------------- faculty
# (id_number, first, middle, last, suffix, department)
FACULTY = [
    ("20050117", "Maria", "Cruz", "Santos", None, "CCS"),
    ("20080342", "Jose", "Lim", "Reyes", None, "CCS"),
    ("20120076", "Patricia", "Tan", "Lim", None, "CCS"),
    ("20150388", "Ramon", "Garcia", "Villareal", None, "CCS"),
    ("20210119", "Paolo", "Ramos", "Domingo", None, "CCS"),
    ("20100521", "Ana Marie", "Lopez", "Bautista", None, "GE"),
    ("20140213", "Eduardo", "Reyes", "Mendoza", "Jr.", "GE"),
    ("20170045", "Cristina", "Dela Paz", "Ocampo", None, "GE"),
    ("20190402", "Miguel", "Santos", "Aquino", None, "GE"),
    ("20230056", "Rowena", "Castillo", "Navarro", None, "GE"),
]

# ---------------------------------------------------------------- students
# The first three are the demo accounts used in the README.
DEMO_STUDENTS = [
    ("12412345", "Juan", "Santos", "Dela Cruz", None),
    ("12354321", "Ana", None, "Villanueva", None),
    ("12510001", "Carlos", "Garcia", "Mendoza", "Jr."),
]
FIRST = ["Andrea", "Bea", "Carla", "Daniel", "Enzo", "Francine", "Gabriel", "Hannah", "Isaac", "Jasmine",
         "Kyle", "Lorraine", "Marco", "Nicole", "Oliver", "Patricia", "Quinn", "Rafael", "Sofia", "Tristan",
         "Ulysses", "Vince", "Wendy", "Xavier", "Yvonne", "Zach", "Alyssa", "Bianca", "Christian", "Denise",
         "Elijah", "Faith", "Gian", "Hazel", "Ivan", "Janelle", "Kevin", "Louise", "Matthew", "Nathan",
         "Paula", "Renz", "Sean", "Trisha", "Vanessa", "Wilson", "Ysabel"]
MIDDLE = ["Reyes", "Cruz", "Bautista", "Garcia", "Mendoza", "Torres", "Flores", "Ramos", None, "Castro",
          "Rivera", "Aquino", None, "Gonzales", "Navarro"]
LAST = ["Santos", "Lim", "Tan", "Dizon", "Pascual", "Villanueva", "Del Rosario", "Ocampo", "Soriano",
        "Manalo", "Cabrera", "De Leon", "Salazar", "Fernandez", "Ignacio", "Lopez", "Sy", "Valdez",
        "Mercado", "Panganiban", "Robles", "Domingo", "Yap", "Chua", "Esguerra"]

def make_students():
    students = list(DEMO_STUDENTS)
    used = {s[0] for s in students}
    batches = ["123", "124", "125", "126"]
    i = 0
    while len(students) < 50:
        batch = batches[i % 4]
        idn = batch + f"{random.randint(0, 99999):05d}"
        if idn in used:
            continue
        used.add(idn)
        suffix = "Jr." if random.random() < 0.04 else None
        students.append((idn, FIRST[i % len(FIRST)], random.choice(MIDDLE), random.choice(LAST), suffix))
        i += 1
    return students

STUDENTS = make_students()

# ---------------------------------------------------------------- current sections
# (code, title, section, units, modality, capacity, is_open, faculty, meetings)
# meetings: (day, start, end, room or None for online)
MH = ("Mon", "Thu")
TF = ("Tue", "Fri")

def twice(days, start, end, room, online_day=None):
    """Two meetings a week, e.g. M/H or T/F. online_day = which day is online (Hybrid)."""
    return [(d, start, end, None if d == online_day else room) for d in days]

CURRENT_SECTIONS = [
    # --- GE / LCC / PE: from the T1 AY 26-27 LCSG consolidated course offerings
    ("GERIZAL", "Ang Buhay at mga Akda ni Rizal", "XY01", 3, "Full F2F", 40, True, "20140213", twice(MH, "16:15", "17:45", "UH305")),
    ("GEETHIC", "Ethics", "XY01", 3, "Full F2F", 40, True, "20100521", twice(TF, "12:45", "14:15", "EKR301")),
    ("GEUSELF", "Understanding the Self", "XY01", 3, "Full F2F", 40, True, "20170045", twice(TF, "11:00", "12:30", "UH301")),
    ("GEWORLD", "The Contemporary World", "XY01", 3, "Full F2F", 40, True, "20190402", twice(MH, "14:30", "16:00", "UH303")),
    ("GESTSOC", "Science, Technology and the Society", "XY01", 3, "Full F2F", 40, True, "20230056", twice(TF, "07:30", "09:00", "EKR303")),
    ("LCASEAN", "The Filipino and ASEAN", "XY01", 3, "Full F2F", 40, True, "20140213", twice(TF, "09:15", "10:45", "UH303")),
    ("GELITPH", "Literatures of the Philippines", "XY01", 3, "Full F2F", 40, True, "20170045", twice(MH, "09:15", "10:45", "UH301")),
    ("LCLSTRI", "Lasallian Studies 3", "XY01", 1, "Full Online", 40, True, "20190402", [("Fri", "13:00", "15:00", None)]),
    ("SAS3000", "Career Development", "X43", 1, "Full Online", 40, True, "20230056", [("Wed", "14:30", "16:00", None)]),
    ("PE2FTEX", "Fitness Exercises", "X11", 2, "Full F2F", 30, True, "20100521", [("Wed", "08:00", "10:00", "Covered Court A")]),
    # --- CCS
    ("CCPROG1", "Logic Formulation and Introductory Programming", "S11", 3, "Full F2F", 35, True, "20210119", twice(MH, "07:30", "09:00", "EKR401")),
    ("CCPROG2", "Programming with Structured Data Types", "S12", 3, "Full F2F", 35, True, "20120076", twice(TF, "14:30", "16:00", "EKR402")),
    ("CCPROG3", "Object-Oriented Programming", "S11", 3, "Hybrid", 35, True, "20120076", twice(MH, "12:45", "14:15", "EKR403", online_day="Thu")),
    ("CCDSTRU", "Discrete Structures", "S13", 3, "Full F2F", 35, True, "20210119", twice(TF, "16:15", "17:45", "EKR404")),
    ("CSARCH2", "Computer Organization and Architecture", "S12", 3, "Full F2F", 35, True, "20150388", twice(MH, "11:00", "12:30", "EKR405")),
    ("CSOPESY", "Introduction to Operating Systems", "S11", 3, "Full Online", 35, True, "20080342", twice(TF, "11:00", "12:30", None)),
    ("CSNETWK", "Introduction to Computer Networks", "S13", 3, "Full F2F", 30, True, "20150388", [("Wed", "10:00", "13:00", "EKR304")]),
    ("CSADPRG", "Advanced Programming", "S13", 3, "Full F2F", 12, True, "20080342", twice(TF, "09:15", "10:45", "EKR305")),
    ("CBDISCM", "Distributed Computing", "S11", 3, "Hybrid", 35, True, "20050117", twice(MH, "09:15", "10:45", "EKR406", online_day="Thu")),
    ("STSWENG", "Software Engineering", "S11", 3, "Full F2F", 35, False, "20050117", twice(MH, "16:15", "17:45", "EKR407")),
]
FULL_SECTION = "CSADPRG"    # filled exactly to capacity
CLOSED_SECTION = "STSWENG"  # is_open = FALSE (already has some students)
ALMOST_FULL_SECTIONS = ["CCPROG3", "CSARCH2"]  # capacity = enrolled + 1: one seat left each

# ---------------------------------------------------------------- past sections (for grades)
# (term_id, code, title, section, units, modality, faculty, meetings)
PAST_SECTIONS = [
    (1, "CSARCH1", "Introduction to Computer Organization and Architecture", "S11", 3, "Full F2F", "20150388", twice(MH, "09:15", "10:45", "EKR401")),
    (1, "MTH101A", "Discrete Mathematics", "S12", 3, "Full F2F", "20210119", twice(TF, "11:00", "12:30", "EKR402")),
    (1, "GEMATMW", "Mathematics in the Modern World", "XY01", 3, "Full F2F", "20190402", twice(MH, "12:45", "14:15", "UH301")),
    (1, "LCLSONE", "Lasallian Studies 1", "XS2A", 1, "Full F2F", "20170045", [("Tue", "08:00", "10:00", "EKR405")]),
    (2, "CCDSALG", "Data Structures and Algorithms", "S11", 3, "Full F2F", "20120076", twice(MH, "11:00", "12:30", "EKR403")),
    (2, "CSALGCM", "Algorithms and Complexity", "S12", 3, "Hybrid", "20050117", twice(TF, "14:30", "16:00", "EKR404", online_day="Fri")),
    (2, "GEPCOMM", "Purposive Communication", "XY01", 3, "Full F2F", "20100521", twice(MH, "07:30", "09:00", "UH305")),
    (2, "NSTP101", "National Service Training Program 1", "XZ08", 3, "Full Online", "20230056", [("Sat", "08:00", "11:00", None)]),
]

GRADE_WEIGHTS = [("4.0", 18), ("3.5", 20), ("3.0", 22), ("2.5", 15), ("2.0", 10), ("1.5", 6), ("1.0", 5), ("0.0", 4)]

# ---------------------------------------------------------------- helpers
def q(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, int):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"

def minutes(t):
    h, m = map(int, t.split(":"))
    return h * 60 + m

def clashes(a, b):
    """True if two lists of meetings overlap on the same day."""
    return any(d1 == d2 and minutes(s1) < minutes(e2) and minutes(s2) < minutes(e1)
               for d1, s1, e1, _ in a for d2, s2, e2, _ in b)

def email(first, last, idn, faculty):
    user = (first.split()[0] + "." + last.replace(" ", "")).lower()
    return f"{user}@dlsu.edu.ph" if faculty else f"{user}.{idn[-4:]}@dlsu.edu.ph"

# ---------------------------------------------------------------- build
lines = [
    "-- SAMPLE DATA, generated by db/tools/generate_seed.py. Don't edit by hand:",
    "-- change the script and run it again, then: docker compose down -v",
    "-- All passwords are set by the Auth node on first start (password: password).",
    "",
]

lines.append("INSERT INTO terms (id, start_year, term_number, is_current) VALUES")
lines.append(",\n".join(f"  ({t[0]}, {t[1]}, {t[2]}, {q(t[3])})" for t in TERMS) + ";")
lines.append("SELECT setval('terms_id_seq', (SELECT max(id) FROM terms));\n")

lines.append("INSERT INTO users (id_number, first_name, middle_name, last_name, suffix, email, password_hash, role) VALUES")
rows = [f"  ({q(f[0])}, {q(f[1])}, {q(f[2])}, {q(f[3])}, {q(f[4])}, {q(email(f[1], f[3], f[0], True))}, 'TO_BE_SET', 'faculty')"
        for f in FACULTY]
rows += [f"  ({q(s[0])}, {q(s[1])}, {q(s[2])}, {q(s[3])}, {q(s[4])}, {q(email(s[1], s[3], s[0], False))}, 'TO_BE_SET', 'student')"
         for s in STUDENTS]
lines.append(",\n".join(rows) + ";\n")

# Sections: current first (ids 1..20), then past
sections = []  # dicts
for c in CURRENT_SECTIONS:
    code, title, sec, units, mod, cap, is_open, fac, meet = c
    sections.append(dict(term=CURRENT, code=code, title=title, section=sec, units=units, modality=mod,
                         capacity=cap, is_open=is_open, faculty=fac, meetings=meet, students=[]))
for p in PAST_SECTIONS:
    term, code, title, sec, units, mod, fac, meet = p
    sections.append(dict(term=term, code=code, title=title, section=sec, units=units, modality=mod,
                         capacity=40, is_open=False, faculty=fac, meetings=meet, students=[]))
for i, s in enumerate(sections, start=1):
    s["id"] = i

current = [s for s in sections if s["term"] == CURRENT]
past = [s for s in sections if s["term"] != CURRENT]
by_code = {s["code"]: s for s in current}

# --- current enrollments: 3 to 5 classes per student, no time conflicts, within capacity
demo_ids = {d[0] for d in DEMO_STUDENTS}
for sid, *_ in STUDENTS:
    mine = []
    # Demo student Juan: always in CBDISCM, never in the full/closed ones (so they can be shown)
    if sid == "12412345":
        mine = [by_code["CBDISCM"], by_code["GEETHIC"]]
    order = current[:]
    random.shuffle(order)
    target = random.randint(3, 5)
    for s in order:
        if len(mine) >= target:
            break
        if s in mine or len(s["students"]) >= s["capacity"]:
            continue
        if sid in demo_ids and s["code"] in (FULL_SECTION, CLOSED_SECTION):
            continue
        if s["code"] == FULL_SECTION:
            continue  # filled separately below
        if any(clashes(s["meetings"], m["meetings"]) for m in mine):
            continue
        mine.append(s)
    for s in mine:
        s["students"].append(sid)

# Fill the full section exactly to capacity with students who have no clash
full = by_code[FULL_SECTION]
for sid, *_ in STUDENTS:
    if len(full["students"]) >= full["capacity"]:
        break
    if sid in demo_ids:
        continue
    theirs = [s for s in current if sid in s["students"]]
    if not any(clashes(full["meetings"], s["meetings"]) for s in theirs):
        full["students"].append(sid)
assert len(full["students"]) == full["capacity"], "not enough students to fill the full section"

# --- past enrollments + grades: batches 123-125 have past terms, batch 126 is new this term
graded = [s for s in STUDENTS if s[0][:3] in ("123", "124", "125")]
grades = []  # (student, section, grade, faculty)
for sid, *_ in graded:
    for s in past:
        s["students"].append(sid)
        grade = random.choices([g for g, _ in GRADE_WEIGHTS], weights=[w for _, w in GRADE_WEIGHTS])[0]
        grades.append((sid, s["id"], grade, s["faculty"]))

# Almost full: shrink the capacity to the current number of students + 1.
# Juan (12412345) has no time clash with either, so he can take a last seat in the demo.
for code in ALMOST_FULL_SECTIONS:
    by_code[code]["capacity"] = len(by_code[code]["students"]) + 1

# --- write sections
lines.append("INSERT INTO courses (id, term_id, code, title, section, units, modality, capacity, enrolled_count, is_open, faculty_id) VALUES")
lines.append(",\n".join(
    f"  ({s['id']}, {s['term']}, {q(s['code'])}, {q(s['title'])}, {q(s['section'])}, {s['units']}, {q(s['modality'])}, "
    f"{s['capacity']}, {len(s['students'])}, {q(s['is_open'])}, {q(s['faculty'])})"
    for s in sections) + ";")
lines.append("SELECT setval('courses_id_seq', (SELECT max(id) FROM courses));\n")

lines.append("-- Day letters on the pages: M=Mon T=Tue W=Wed H=Thu F=Fri S=Sat. room NULL = online.")
lines.append("INSERT INTO course_schedules (course_id, day, start_time, end_time, room) VALUES")
lines.append(",\n".join(
    f"  ({s['id']}, {q(d)}, {q(st)}, {q(en)}, {q(room)})"
    for s in sections for d, st, en, room in s["meetings"]) + ";\n")

lines.append("INSERT INTO enrollments (student_id, course_id) VALUES")
lines.append(",\n".join(f"  ({q(sid)}, {s['id']})" for s in sections for sid in s["students"]) + ";\n")

lines.append("INSERT INTO grades (student_id, course_id, grade, uploaded_by) VALUES")
lines.append(",\n".join(f"  ({q(sid)}, {cid}, {g}, {q(fac)})" for sid, cid, g, fac in grades) + ";")

OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")

# ---------------------------------------------------------------- summary
print(f"Wrote {OUT}")
print(f"  {len(FACULTY)} faculty, {len(STUDENTS)} students")
print(f"  {len(current)} current sections, {len(past)} past sections")
print(f"  {sum(len(s['students']) for s in current)} current enrollments, {len(grades)} grades")
for s in current:
    print(f"    {s['code']:8} {s['section']:5} {len(s['students']):3}/{s['capacity']:<3} {'OPEN' if s['is_open'] else 'CLOSED'}")
