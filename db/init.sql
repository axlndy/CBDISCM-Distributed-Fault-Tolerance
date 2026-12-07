-- Runs automatically the first time the PostgreSQL container starts.
-- All tables are created now so every service has what it needs later.

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  id_number     VARCHAR(20)  UNIQUE NOT NULL,   -- e.g. 12012345 (used to log in)
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(10)  NOT NULL CHECK (role IN ('student', 'faculty'))
);

CREATE TABLE courses (
  id             SERIAL PRIMARY KEY,
  code           VARCHAR(20)  NOT NULL,
  title          VARCHAR(100) NOT NULL,
  section        VARCHAR(10)  NOT NULL,
  units          INT          NOT NULL DEFAULT 3,
  capacity       INT          NOT NULL CHECK (capacity > 0),
  enrolled_count INT          NOT NULL DEFAULT 0,
  is_open        BOOLEAN      NOT NULL DEFAULT TRUE,
  faculty_id     INT          REFERENCES users(id),
  schedule       VARCHAR(50),
  UNIQUE (code, section),
  CHECK (enrolled_count <= capacity)              -- can never overbook
);

CREATE TABLE enrollments (
  id          SERIAL PRIMARY KEY,
  student_id  INT NOT NULL REFERENCES users(id),
  course_id   INT NOT NULL REFERENCES courses(id),
  term        VARCHAR(20) NOT NULL,
  enrolled_at TIMESTAMP   NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, course_id, term)            -- no double enrollment
);

CREATE TABLE grades (
  id          SERIAL PRIMARY KEY,
  student_id  INT NOT NULL REFERENCES users(id),
  course_id   INT NOT NULL REFERENCES courses(id),
  term        VARCHAR(20)  NOT NULL,
  grade       NUMERIC(2,1) NOT NULL CHECK (grade IN (0.0, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0)),
  uploaded_by INT NOT NULL REFERENCES users(id),
  uploaded_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, course_id, term)
);

-- ---------- Sample data ----------
-- Passwords are placeholders for now; the Auth service step will replace them with real bcrypt hashes.
INSERT INTO users (id_number, name, email, password_hash, role) VALUES
  ('F001',     'Prof. Maria Santos', 'maria.santos@school.edu', 'TO_BE_SET', 'faculty'),
  ('F002',     'Prof. Jose Reyes',   'jose.reyes@school.edu',   'TO_BE_SET', 'faculty'),
  ('12012345', 'Juan Dela Cruz',     'juan.delacruz@school.edu','TO_BE_SET', 'student'),
  ('12054321', 'Ana Villanueva',     'ana.villanueva@school.edu','TO_BE_SET', 'student');

INSERT INTO courses (code, title, section, units, capacity, enrolled_count, is_open, faculty_id, schedule) VALUES
  ('CBDISCM', 'Distributed Computing',            'S11', 3, 40, 12, TRUE,  1, 'MW 09:15-10:45'),
  ('STDISCM', 'Parallel Computing',               'S12', 3, 35, 35, TRUE,  1, 'TH 11:00-12:30'),
  ('CSOPESY', 'Operating Systems',                'S11', 3, 40, 20, TRUE,  2, 'MW 12:45-14:15'),
  ('CSADPRG', 'Advanced Programming',             'S13', 3, 30,  5, TRUE,  2, 'TH 14:30-16:00'),
  ('CCPROG3', 'Object-Oriented Programming',      'S15', 3, 40, 18, FALSE, 1, 'MW 16:15-17:45');

-- Past grades so "view previous grades" has something to show
INSERT INTO grades (student_id, course_id, term, grade, uploaded_by) VALUES
  (3, 5, 'AY2025-T3', 3.5, 1),
  (4, 5, 'AY2025-T3', 4.0, 1);
