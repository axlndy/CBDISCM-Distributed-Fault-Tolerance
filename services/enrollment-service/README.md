# Enrollment Service (Enrollment node)

**Job:** lets students enroll in open courses.

**Port:** 50053

## Folders

```
enrollment-service/
├── controllers/   ← the logic (check if the course is open and has slots, then enroll)
└── models/        ← database queries (INSERT into enrollments, update slot count)
```

## What this node needs to do

- Enroll a student in a course
- Only students can enroll (not faculty)
- Don't allow enrolling if the course is closed or full
- Don't allow enrolling in the same course twice
- Show the courses a student is currently enrolled in

## Database tables it uses

- `enrollments`
- `courses` (to check slots and add 1 to the enrolled count)

## If this node is down

Students can't enroll. Login, viewing courses and grades still work.
