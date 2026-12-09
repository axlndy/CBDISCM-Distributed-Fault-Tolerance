# Database layout

SQL: `db/init.sql`. After changing it, reset the database: `docker compose down -v`, then `docker compose up -d --build`.

```
DATABASE: enrollment

TYPES (enums)
  user_role = 'student' | 'faculty'
  weekday   = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'
  modality  = 'Full Online' | 'Full F2F' | 'Hybrid'

------------------------------------------------------------
users
------------------------------------------------------------
  id_number       CHAR(8)       PK, exactly 8 digits (used to log in)
  first_name      VARCHAR(50)   NOT NULL
  middle_name     VARCHAR(50)   optional
  last_name       VARCHAR(50)   NOT NULL
  suffix          VARCHAR(10)   optional   (Jr., Sr., III)
  email           VARCHAR(100)  UNIQUE, NOT NULL
  password_hash   VARCHAR(255)  NOT NULL
  role            user_role     NOT NULL

------------------------------------------------------------
terms
------------------------------------------------------------
  id              SERIAL        PK
  start_year      INT           NOT NULL   (2026 = AY 2026-2027)
  term_number     INT           NOT NULL, 1 to 3
  is_current      BOOLEAN       NOT NULL, default FALSE
  UNIQUE (start_year, term_number)
  only one row can be is_current = TRUE

------------------------------------------------------------
courses                 (one row = one section offered in one term)
------------------------------------------------------------
  id              SERIAL        PK
  term_id         INT           FK -> terms.id, NOT NULL
  code            VARCHAR(20)   NOT NULL
  title           VARCHAR(100)  NOT NULL
  section         VARCHAR(10)   NOT NULL
  units           INT           NOT NULL, default 3
  modality        modality      NOT NULL
  capacity        INT           NOT NULL, > 0
  enrolled_count  INT           NOT NULL, default 0, <= capacity
  is_open         BOOLEAN       NOT NULL, default TRUE
  faculty_id      CHAR(8)       FK -> users.id_number
  UNIQUE (term_id, code, section)

------------------------------------------------------------
course_schedules        (one row per class meeting)
------------------------------------------------------------
  id              SERIAL        PK
  course_id       INT           FK -> courses.id, NOT NULL
  day             weekday       NOT NULL
  start_time      TIME          NOT NULL
  end_time        TIME          NOT NULL, > start_time
  room            VARCHAR(20)   optional (empty for online meetings)
  UNIQUE (course_id, day, start_time)

------------------------------------------------------------
enrollments
------------------------------------------------------------
  id              SERIAL        PK
  student_id      CHAR(8)       FK -> users.id_number, NOT NULL
  course_id       INT           FK -> courses.id, NOT NULL
  enrolled_at     TIMESTAMP     NOT NULL, default NOW()
  UNIQUE (student_id, course_id)   (no double enrollment)

------------------------------------------------------------
grades
------------------------------------------------------------
  id              SERIAL        PK
  student_id      CHAR(8)       FK -> users.id_number, NOT NULL
  course_id       INT           FK -> courses.id, NOT NULL
  grade           NUMERIC(2,1)  NOT NULL, one of 0.0 1.0 1.5 2.0 2.5 3.0 3.5 4.0
  uploaded_by     CHAR(8)       FK -> users.id_number, NOT NULL   (faculty)
  uploaded_at     TIMESTAMP     NOT NULL, default NOW()
  UNIQUE (student_id, course_id)   (one grade per course offering)

------------------------------------------------------------
revoked_tokens          (logged-out tokens)
------------------------------------------------------------
  jti             VARCHAR(64)   PK   (token ID from the JWT)
  expires_at      TIMESTAMP     NOT NULL   (when the token would have expired)

------------------------------------------------------------
RELATIONSHIPS
------------------------------------------------------------
  terms           1 ---- * courses           (term_id)
  users (faculty) 1 ---- * courses           (faculty_id)
  courses         1 ---- * course_schedules  (course_id)
  users (student) 1 ---- * enrollments       (student_id)
  courses         1 ---- * enrollments       (course_id)
  users (student) 1 ---- * grades            (student_id)
  courses         1 ---- * grades            (course_id)
  users (faculty) 1 ---- * grades            (uploaded_by)

------------------------------------------------------------
WHICH NODE USES WHICH TABLE
------------------------------------------------------------
  Auth node        -> users, revoked_tokens
  Course node      -> courses, course_schedules, terms, users (faculty name)
  Enrollment node  -> enrollments, courses (enrolled_count), terms
  Grades node      -> grades, courses, enrollments (class list), terms, users
```

## Design notes

- **`id_number` is the primary key.** It's a unique 8-digit school ID that never changes, so a second ID would be duplicate data. Stored as `CHAR(8)` (not a number) so leading zeros are kept.
- **Enums** (`user_role`, `weekday`, `modality`) only accept the listed values. `weekday` also sorts Mon to Sat in the right order.
- **The term comes from the course.** Each `courses` row belongs to one term, so `enrollments` and `grades` don't store the term again.
- **Only one current term.** A unique index allows only one row with `is_current = TRUE`. Pages only show current-term sections; My Grades shows all terms.
- **Names are split** into first, middle (optional), last and suffix (optional). Pages build the display name, e.g. "Juan Dela Cruz" or "Dela Cruz, Juan S." in class lists.
- **`enrolled_count`** could be computed by counting enrollments, but is kept so the "no overbooking" check is simple and fast. The Enrollment node updates it in the same transaction as the new enrollment.
- **Sample `enrolled_count` values** for current-term sections (12, 35, 20…) are made up so the seat bars have something to show; only a few real enrollment rows exist.

## Useful queries

Student schedule (current term):
```sql
SELECT c.code, c.section, s.day, s.start_time, s.end_time, s.room
FROM enrollments e
JOIN courses c          ON c.id = e.course_id
JOIN terms t            ON t.id = c.term_id AND t.is_current
JOIN course_schedules s ON s.course_id = c.id
WHERE e.student_id = '12012345'
ORDER BY s.day, s.start_time;
```

Faculty schedule (current term):
```sql
SELECT c.code, c.section, s.day, s.start_time, s.end_time, s.room
FROM courses c
JOIN terms t            ON t.id = c.term_id AND t.is_current
JOIN course_schedules s ON s.course_id = c.id
WHERE c.faculty_id = '10000002'
ORDER BY s.day, s.start_time;
```
