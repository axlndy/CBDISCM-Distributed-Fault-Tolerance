# Grades Service (Grades node)

**Job:** students view their past grades, faculty upload grades.

**Port:** 50054

## Folders

```
grades-service/
├── controllers/   ← the logic (who can see or upload which grades)
└── models/        ← database queries (SELECT / INSERT grades)
```

## What this node needs to do

- Students: see their own previous grades only
- Faculty: upload grades for students in the courses they teach
- Only accept valid grades (0.0, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0)

## Database tables it uses

- `grades`
- `enrollments` (to check that the student is actually in that course)

## If this node is down

Viewing and uploading grades won't work. Login, courses and enrollment still work.
