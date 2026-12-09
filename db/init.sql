-- Runs automatically the first time the PostgreSQL container starts.
-- After changing this file, reset the database: docker compose down -v
-- Full layout with explanations: db/SCHEMA.md

-- ---------- Types ----------
CREATE TYPE user_role AS ENUM ('student', 'faculty');
CREATE TYPE weekday   AS ENUM ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat');
CREATE TYPE modality  AS ENUM ('Full Online', 'Full F2F', 'Hybrid');

-- ---------- Tables ----------
CREATE TABLE users (
  id_number     CHAR(8)      PRIMARY KEY CHECK (id_number ~ '^[0-9]{8}$'),  -- 8-digit school ID, used to log in
  first_name    VARCHAR(50)  NOT NULL,
  middle_name   VARCHAR(50),
  last_name     VARCHAR(50)  NOT NULL,
  suffix        VARCHAR(10),                                                -- Jr., Sr., III
  email         VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          user_role    NOT NULL
);

-- start_year 2026 = AY 2026-2027. Only one term can be the current one.
CREATE TABLE terms (
  id          SERIAL  PRIMARY KEY,
  start_year  INT     NOT NULL CHECK (start_year BETWEEN 2000 AND 2100),
  term_number INT     NOT NULL CHECK (term_number BETWEEN 1 AND 3),
  is_current  BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (start_year, term_number)
);
CREATE UNIQUE INDEX one_current_term ON terms (is_current) WHERE is_current;

-- One row = one section offered in one term
CREATE TABLE courses (
  id             SERIAL       PRIMARY KEY,
  term_id        INT          NOT NULL REFERENCES terms(id),
  code           VARCHAR(20)  NOT NULL,
  title          VARCHAR(100) NOT NULL,
  section        VARCHAR(10)  NOT NULL,
  units          INT          NOT NULL DEFAULT 3 CHECK (units > 0),
  modality       modality     NOT NULL,
  capacity       INT          NOT NULL CHECK (capacity > 0),
  enrolled_count INT          NOT NULL DEFAULT 0 CHECK (enrolled_count >= 0),
  is_open        BOOLEAN      NOT NULL DEFAULT TRUE,
  faculty_id     CHAR(8)      REFERENCES users(id_number),
  UNIQUE (term_id, code, section),
  CHECK (enrolled_count <= capacity)              -- can never overbook
);

-- One row per class meeting. "MW 09:15-10:45" = two rows (Mon and Wed).
-- room is empty for online meetings.
CREATE TABLE course_schedules (
  id         SERIAL  PRIMARY KEY,
  course_id  INT     NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  day        weekday NOT NULL,
  start_time TIME    NOT NULL,
  end_time   TIME    NOT NULL,
  room       VARCHAR(20),
  CHECK (end_time > start_time),
  UNIQUE (course_id, day, start_time)
);

-- The term comes from the course (each course row belongs to one term)
CREATE TABLE enrollments (
  id          SERIAL    PRIMARY KEY,
  student_id  CHAR(8)   NOT NULL REFERENCES users(id_number),
  course_id   INT       NOT NULL REFERENCES courses(id),
  enrolled_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, course_id)                  -- no double enrollment
);

CREATE TABLE grades (
  id          SERIAL       PRIMARY KEY,
  student_id  CHAR(8)      NOT NULL REFERENCES users(id_number),
  course_id   INT          NOT NULL REFERENCES courses(id),
  grade       NUMERIC(2,1) NOT NULL CHECK (grade IN (0.0, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0)),
  uploaded_by CHAR(8)      NOT NULL REFERENCES users(id_number),
  uploaded_at TIMESTAMP    NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, course_id)                  -- one grade per student per course offering
);

-- Logged-out tokens. The Auth node adds a token's ID (jti) here on logout,
-- so that token can't be used again even if it hasn't expired yet.
CREATE TABLE revoked_tokens (
  jti        VARCHAR(64) PRIMARY KEY,
  expires_at TIMESTAMP   NOT NULL
);

-- ---------- Sample data ----------
-- Passwords are placeholders; the Auth node step will replace them with real bcrypt hashes.
INSERT INTO users (id_number, first_name, middle_name, last_name, suffix, email, password_hash, role) VALUES
  ('10000001', 'Maria',  'Cruz',   'Santos',     NULL,  'maria.santos@school.edu',  'TO_BE_SET', 'faculty'),
  ('10000002', 'Jose',   'Lim',    'Reyes',      NULL,  'jose.reyes@school.edu',    'TO_BE_SET', 'faculty'),
  ('12012345', 'Juan',   'Santos', 'Dela Cruz',  NULL,  'juan.delacruz@school.edu', 'TO_BE_SET', 'student'),
  ('12054321', 'Ana',    NULL,     'Villanueva', NULL,  'ana.villanueva@school.edu','TO_BE_SET', 'student'),
  ('12100001', 'Carlos', 'Garcia', 'Mendoza',    'Jr.', 'carlos.mendoza@school.edu','TO_BE_SET', 'student');

INSERT INTO terms (id, start_year, term_number, is_current) VALUES
  (1, 2025, 2, FALSE),
  (2, 2025, 3, FALSE),
  (3, 2026, 1, TRUE);    -- current term: AY 2026-2027, Term 1
SELECT setval('terms_id_seq', 3);

-- Current term (term 3): what students can see and enroll in
INSERT INTO courses (id, term_id, code, title, section, units, modality, capacity, enrolled_count, is_open, faculty_id) VALUES
  (1, 3, 'CBDISCM', 'Distributed Computing',       'S11', 3, 'Hybrid',      40, 12, TRUE,  '10000001'),
  (2, 3, 'STDISCM', 'Parallel Computing',          'S12', 3, 'Full F2F',    35, 35, TRUE,  '10000001'),
  (3, 3, 'CSOPESY', 'Operating Systems',           'S11', 3, 'Full Online', 40, 20, TRUE,  '10000002'),
  (4, 3, 'CSADPRG', 'Advanced Programming',        'S13', 3, 'Full F2F',    30,  5, TRUE,  '10000002'),
  (5, 3, 'CCPROG3', 'Object-Oriented Programming', 'S15', 3, 'Hybrid',      40, 18, FALSE, '10000001');

-- Past terms (terms 1 and 2): only here so past grades have a course to point to
INSERT INTO courses (id, term_id, code, title, section, units, modality, capacity, enrolled_count, is_open, faculty_id) VALUES
  (6,  1, 'CCPROG2', 'Programming with Structured Data Types', 'S11', 3, 'Full F2F',    40, 2, FALSE, '10000001'),
  (7,  1, 'CSARCH1', 'Computer Architecture 1',                'S12', 3, 'Hybrid',      40, 2, FALSE, '10000002'),
  (8,  1, 'MTH101A', 'Discrete Mathematics',                   'S13', 3, 'Full Online', 40, 1, FALSE, '10000002'),
  (9,  2, 'CCPROG3', 'Object-Oriented Programming',            'S15', 3, 'Hybrid',      40, 2, FALSE, '10000001'),
  (10, 2, 'CSALGCM', 'Algorithms and Complexity',              'S11', 3, 'Full F2F',    40, 1, FALSE, '10000002'),
  (11, 2, 'CCDSTRU', 'Data Structures',                        'S12', 3, 'Full F2F',    40, 1, FALSE, '10000001');
SELECT setval('courses_id_seq', 11);

-- Day letters on the Courses page: M=Mon T=Tue W=Wed H=Thu F=Fri S=Sat
INSERT INTO course_schedules (course_id, day, start_time, end_time, room) VALUES
  (1, 'Mon', '09:15', '10:45', 'GK 304'),   -- Hybrid: Monday in a room,
  (1, 'Wed', '09:15', '10:45', NULL),       --         Wednesday online
  (2, 'Tue', '11:00', '12:30', 'GK 210'),
  (2, 'Thu', '11:00', '12:30', 'GK 210'),
  (3, 'Mon', '12:45', '14:15', NULL),
  (3, 'Wed', '12:45', '14:15', NULL),
  (4, 'Tue', '14:30', '16:00', 'GK 306'),
  (4, 'Thu', '14:30', '16:00', 'GK 306'),
  (5, 'Mon', '16:15', '17:45', 'AG 1203'),
  (5, 'Wed', '16:15', '17:45', NULL);

-- Current term: Juan and Carlos are enrolled in CBDISCM (so Upload Grades has a class list)
-- Past terms: enrollments that match the past grades below
INSERT INTO enrollments (student_id, course_id) VALUES
  ('12012345', 1), ('12100001', 1),
  ('12012345', 6), ('12012345', 7), ('12012345', 8),
  ('12054321', 6), ('12054321', 7),
  ('12012345', 9), ('12012345', 10), ('12012345', 11),
  ('12054321', 9);

INSERT INTO grades (student_id, course_id, grade, uploaded_by) VALUES
  ('12012345', 6,  3.0, '10000001'),
  ('12012345', 7,  2.5, '10000002'),
  ('12012345', 8,  0.0, '10000002'),
  ('12054321', 6,  3.5, '10000001'),
  ('12054321', 7,  3.0, '10000002'),
  ('12012345', 9,  3.5, '10000001'),
  ('12012345', 10, 4.0, '10000002'),
  ('12012345', 11, 3.0, '10000001'),
  ('12054321', 9,  4.0, '10000001');
