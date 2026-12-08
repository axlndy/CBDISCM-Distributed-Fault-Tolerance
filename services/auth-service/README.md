# Auth Service (Auth node)

**Job:** login and logout. Gives the user a JWT (a "ticket") that proves who they are.

**Port:** 50051

## Folders

```
auth-service/
├── controllers/   ← the logic (check password, create JWT, logout)
└── models/        ← database queries (find user by ID number)
```

## What this node needs to do

- Log in: check the ID number and password, then give back a JWT
- Log out: make the JWT no longer valid
- Tell the other nodes who the user is and if they're a student or faculty

## Database tables it uses

- `users`

## If this node is down

Nobody can log in or log out. Users who are already logged in should still be able to use the other features.
