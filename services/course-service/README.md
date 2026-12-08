# Course Service (Course node) ✅ done

**Job:** shows the list of available courses.

**Port:** 50052

## Folders

```
course-service/
├── controllers/   ← the logic (list courses, get one course)
└── models/        ← database queries (SELECT from courses)
```

## What this node does

- List all courses, or only the open ones
- Get the details of one course

## Database tables it uses

- `courses`
- `users` (only to show the faculty's name)

## If this node is down

The Courses page shows "Course service is currently unavailable." Everything else still works.
