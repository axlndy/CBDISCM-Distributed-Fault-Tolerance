# CBDISCM: Distributed Fault-Tolerant Online Enrollment System

An online enrollment system split across multiple nodes. Each feature runs on its own node and the nodes talk to each other over **gRPC**. If one node goes down, only its feature stops working; the rest of the app keeps running.

**Stack:** React (Vite) · Node.js + Express · gRPC (`@grpc/grpc-js`) · PostgreSQL (Primary + Replica) · Docker Compose

## Architecture

```
Browser (React)
   │  fetch / JSON
   ▼
VIEW NODE  (React + Express gateway)          :4000   ✅ done
   │  gRPC
   ├──► AUTH NODE        (login / JWT)         :50051   ✅ done
   ├──► COURSE NODE      (view courses)        :50052   ✅ done
   ├──► ENROLLMENT NODE  (enroll)              :50053   ✅ done
   ├──► GRADES NODE      (view / upload)       :50054   ✅ done
   └──► SCHEDULE NODE    (weekly schedule)     :50055   ✅ done (bonus #2)
                 │  SQL (connection pool + failover)
                 ▼
     DATABASE PRIMARY (PostgreSQL)             :5432   ✅ done
                 │  streaming replication
                 ▼
     DATABASE REPLICA (PostgreSQL, read-only)  :5433   ✅ done
```

### Where the MVC is

| Part | Folder |
|---|---|
| **View** | `view-node/` only: React pages (`client/`) plus a small Express server (`server/`) that forwards requests over gRPC and verifies JWTs. No business logic. |
| **Controller** | `services/*/controllers/`, on the separate service nodes (the actual logic) |
| **Model** | `services/*/models/`, on the separate service nodes (SQL queries to PostgreSQL) |

The View is a node on its own, and the controllers/API live on separate nodes, connected by gRPC.

Request flow: React page → View node route → **gRPC** → service controller → model → PostgreSQL (Primary / Replica)

## Folder structure

```
proto/                    gRPC contracts shared by all nodes (.proto files)
db/
  init.sql                tables + sample data (runs automatically in Docker)
  SCHEMA.md               schema reference and relationships
  primary/                replication setup script for PostgreSQL primary
  replica/                entrypoint script for PostgreSQL streaming replica
view-node/
  client/                 React app (View)
  server/                 Express: serves React, JWT middleware, forwards /api requests over gRPC
  Dockerfile
services/
  auth-service/           Auth node: gRPC server + bcrypt/JWT + token revocation + failover pg.Pool
  course-service/         Course node: gRPC server + controllers + models + failover pg.Pool
  enrollment-service/     Enrollment node: gRPC server + atomic seat-locking + pg.Pool
  grades-service/         Grades node: gRPC server + student/faculty grade management + failover pg.Pool
  schedule-service/       Schedule node: weekly class schedule for students and faculty + failover pg.Pool
docker-compose.yml        starts every node (including DB primary & replica) with one command
```

## Quick start (for groupmates)

### 1. Install these once

- **Git**: https://git-scm.com
- **Docker Desktop**: https://www.docker.com/products/docker-desktop (on Windows, allow it to enable WSL 2 and restart)
- **Node.js LTS** (only needed if you run without Docker): https://nodejs.org

Check that they work:

```bash
git --version
docker -v
docker compose version
```

### 2. Get the code

```bash
git clone https://github.com/axlndy/CBDISCM-Distributed-Fault-Tolerance.git
cd CBDISCM-Distributed-Fault-Tolerance
```

### 3. Start everything

Make sure **Docker Desktop is open and running**.

Optional: create your own settings file. Without it, a default `JWT_SECRET` is used, which is fine for local testing.

```bash
copy .env.example .env      # Windows (use cp on Mac/Linux), then change JWT_SECRET
```

Then start everything:

```bash
docker compose up -d --build
```

The first run takes a few minutes (it downloads, builds, and initializes primary + replica replication). When it's done, `docker compose ps` should show all **8 containers** as `Up` / `Healthy`:

| Container | Node | Port |
|---|---|---|
| `view-node` | View (React + gateway) | 4000 |
| `auth-service` | Auth | 50051 |
| `course-service` | Course | 50052 |
| `enrollment-service` | Enrollment | 50053 |
| `grades-service` | Grades | 50054 |
| `schedule-service` | Schedule | 50055 |
| `enrollment-db` | Database primary | 5432 |
| `enrollment-db-replica` | Database replica (read-only) | 5433 |

### 4. Open the app

Go to **http://localhost:4000** and log in with a sample account (e.g., student `12412345` or faculty `20050117`, password `password`).

### 5. When you're done

```bash
docker compose down
```

### Everyday commands

| What you want | Command |
|---|---|
| Start all nodes | `docker compose up -d` |
| Start after changing code or pulling updates | `docker compose up -d --build` |
| See which nodes are running | `docker compose ps` |
| See one node's logs | `docker compose logs -f grades-service` (Ctrl+C stops viewing only) |
| Stop one node (fault test) | `docker compose stop grades-service` |
| Start it again | `docker compose start grades-service` |
| Stop primary DB (DB failover test) | `docker compose stop postgres` |
| Stop everything | `docker compose down` |
| Reset both DB volumes (re-runs `db/init.sql` & replication) | `docker compose down -v` then `docker compose up -d --build` |

### Getting your groupmates' latest changes

```bash
git pull
docker compose up -d --build
```

If someone changed `db/init.sql` or replication scripts under `db/`, also reset the database volumes (`docker compose down -v`) before rebuilding.

### Troubleshooting

- **`no configuration file provided: not found`**: you're in the wrong folder. `cd` into the project folder first.
- **`error during connect` / `cannot connect to the Docker daemon`**: Docker Desktop isn't running. Open it and wait for "Engine running".
- **`port is already allocated`**: something else is using port 4000, 5432, 5433, or 50051–50055 (often a local PostgreSQL install on 5432). Stop that program, or change the left-side port in `docker-compose.yml`.
- **Page loads but says "unavailable"**: check `docker compose ps`. If a node isn't running, start it and check its logs.
- **Replica fails to start after pulling updates**: run `docker compose down -v` then `docker compose up -d --build` so `00-replication.sh` creates the `replicator` user on a fresh primary volume.

## How to run (detailed)

### Option A: Docker (recommended)

Requirements: Docker Desktop running.

```bash
docker compose up -d --build
```

Open **http://localhost:4000**.

Stop everything with `docker compose down`. To wipe primary + replica data and re-run `init.sql`: `docker compose down -v`.

### Option B: Without Docker (one terminal per node)

Requirements: Node.js 20+, and a PostgreSQL database (local install or Supabase). Ensure `JWT_SECRET` matches across `auth-service` and `view-node/server`.

1. Create the tables: run `db/init.sql` on your database (pgAdmin, DBeaver, or the Supabase SQL editor).
2. **Auth node**
   ```bash
   cd services/auth-service
   copy .env.example .env      # Windows (use cp on Mac/Linux), then edit DATABASE_URL / JWT_SECRET
   npm install
   npm start
   ```
3. **Course node**
   ```bash
   cd services/course-service
   copy .env.example .env
   npm install
   npm start
   ```
4. **Enrollment node**
   ```bash
   cd services/enrollment-service
   copy .env.example .env
   npm install
   npm start
   ```
5. **Grades node**
   ```bash
   cd services/grades-service
   copy .env.example .env
   npm install
   npm start
   ```
6. **Schedule node**
   ```bash
   cd services/schedule-service
   copy .env.example .env
   npm install
   npm start
   ```
7. **View node, gateway**
   ```bash
   cd view-node/server
   copy .env.example .env      # ensure JWT_SECRET matches auth-service
   npm install
   npm start
   ```
8. **View node, React (development mode with hot reload)**
   ```bash
   cd view-node/client
   npm install
   npm run dev
   ```
   Open **http://localhost:5173**. (Or run `npm run build` once and open http://localhost:4000.)

## UI (View node)

### Preview the UI without the backend (mock mode)

```bash
cd view-node/client
npm install
npm run dev:mock
```

Open **http://localhost:5173** and log in with `12412345` (student) or `20050117` (faculty), password `password`. Mock data resets on refresh.

Normal mode (`npm run dev`, or Docker) calls the real gRPC nodes.

### API the pages expect

Each file in `view-node/client/src/api/` lists the exact endpoints and data its page uses (`auth.js`, `courses.js`, `enrollments.js`, `grades.js`, `schedule.js`).

### Pages

| Page | Who | Node(s) it uses |
|---|---|---|
| Login | everyone | Auth |
| Courses (+ Enroll button) | everyone (enroll: students) | Course, Enrollment |
| My schedule | everyone | Schedule |
| My grades | students | Grades |
| Upload grades | faculty | Grades |

Every page except Login needs a login. The navbar shows only the links for the logged-in role.

### Design rules

Simple style: green top bar (La Salle green `#00703C`), light gray page, white tables. Everything is in `view-node/client/src/styles.css`. Reuse the existing classes and components so every page looks consistent:

- `PageHeader`: page title, with only the current term under it (no extra description text)
- `ServiceDown`: the red "unavailable" box shown when a node is down
- `SeatsBar`: seats taken (green, amber at 90%, red when full)
- `utils/schedule.jsx` → `ScheduleCells`: the **Schedule | Room** columns used by both Courses and My schedule.
  One line per meeting (`T 14:30-16:00`, `H 14:30-16:00`). If every meeting is in the same room, the room is shown once; otherwise one room per line. Empty room = `Online`, or `TBA` for F2F classes without a room yet.
- Day letters follow DLSU: M T W **H** (Thursday) F S
- Left-aligned pages; the login box is the only centered element
- Big numbers only where they matter (cumulative GPA on My grades)

## Fault tolerance tests

With all 8 containers running in Docker, stop any single node to verify isolated failure, then start it again (no restart of `view-node` is needed):

- **Auth node down:** `docker compose stop auth-service` → new logins and logouts return **503** ("Login is unavailable right now"), while **already logged-in users stay logged in** and can keep using Courses, Enrollment, and Grades via stateless JWT verification in the gateway. Restore with `docker compose start auth-service`.
- **Course node down:** `docker compose stop course-service` → Courses page shows **"Course service is currently unavailable"** while auth and grades stay up. Restore with `docker compose start course-service`.
- **Enrollment node down:** `docker compose stop enrollment-service` → Courses table still loads from `course-service`, while only the enrollment banner displays **"Enrollment service is currently unavailable"** and enroll buttons degrade to read-only status tags. Restore with `docker compose start enrollment-service`.
- **Grades node down:** `docker compose stop grades-service` → Student **My grades** and Faculty **Upload grades** show **"Grades service is currently unavailable"** while login, courses, and enrollment keep working. Restore with `docker compose start grades-service`.
- **Schedule node down:** `docker compose stop schedule-service` → only **My schedule** shows **"Schedule service is currently unavailable"**; every other page keeps working. Restore with `docker compose start schedule-service`.
- **Primary database down (Bonus #1 failover):** `docker compose stop postgres` → services configured with `DATABASE_REPLICA_URL` automatically fail over to `postgres-replica` (after a 1s connect timeout) so reads (logging in, viewing courses, grades and schedules) stay online while writes (enrolling, uploading grades) fail gracefully. Restore with `docker compose start postgres`.

### Database failover demo (step by step)

Start with everything running, then:

1. **Check replication:** change data on the primary and read it from the replica.
   ```bash
   docker exec enrollment-db psql -U enrollment -d enrollment -c "UPDATE courses SET enrolled_count = 13 WHERE id = 1;"
   docker exec enrollment-db-replica psql -U enrollment -d enrollment -c "SELECT enrolled_count FROM courses WHERE id = 1;"
   ```
   The replica shows **13**. (Set it back to 12 afterwards.)
2. **Stop the primary:** `docker compose stop postgres`
3. **Show reads still work:** log in, open Courses, My grades, My schedule. `docker compose logs course-service` shows `Primary database unreachable ... Using the replica.`
4. **Show writes are blocked:** enrolling fails, because the replica is read-only.
5. *(Optional)* **Promote the replica** so writes work again:
   ```bash
   docker exec enrollment-db-replica psql -U enrollment -d enrollment -c "SELECT pg_promote();"
   ```
   The services automatically send writes to it, with no code changes.
6. **Reset afterwards:** `docker compose down -v` then `docker compose up -d --build`.
   Don't start the old primary again after promoting, or there will be two primaries with different data (split-brain).

**Important:** keep the other nodes running while the primary is down. Don't rebuild or restart them during the test: the Auth node writes to the database when it starts, which fails on the read-only replica.

How it works:
- Every gRPC call from the gateway uses a **2-second deadline**.
- If a service node is down, gRPC returns `UNAVAILABLE` / `DEADLINE_EXCEEDED`, which the gateway maps to HTTP **503** for that feature only.
- `view-node/server/middleware/requireAuth.js` verifies JWTs locally with the shared `JWT_SECRET`, keeping active sessions alive across nodes even if `auth-service` goes offline.
- Each service uses `pg.Pool` (`max: 10`) for connection pooling and fails over read queries to `postgres-replica` when the primary DB is unreachable.
- The View node has no `depends_on` for any service node, so it starts and runs even when backend nodes are off.

## Running on separate laptops / VMs

Each node folder can run on its own machine. On the View node, point to the other machines' IP addresses in `view-node/server/.env`:

```
AUTH_SERVICE_URL=192.168.1.22:50051
COURSE_SERVICE_URL=192.168.1.23:50052
ENROLLMENT_SERVICE_URL=192.168.1.24:50053
GRADES_SERVICE_URL=192.168.1.25:50054
SCHEDULE_SERVICE_URL=192.168.1.26:50055
JWT_SECRET=<same-secret-as-auth-service>
```

All machines must be on the same network (or connected via Tailscale), and the gRPC ports (50051–50055) must be allowed through the firewall. The service nodes also need to reach the database machine on 5432 (primary) and 5433 (replica).

## Sample accounts (password: `password`)

The sample data (`db/seed.sql`) has **10 faculty, 50 students and 20 current sections** (10 GE/LCC/PE using days, times and rooms from the T1 AY 26-27 LCSG course offerings, plus 10 CCS). Names are made up. Passwords are set to `password` by the Auth node on first start.

**ID formats** (checked by the database):
- Students: `123xxxxx` to `126xxxxx` (first 3 digits = batch)
- Faculty: `20YYxxxx` (first 4 digits = the year they started)

**Demo accounts:**

| ID number | Name | Role | Good for showing |
|---|---|---|---|
| `12412345` | Juan Dela Cruz | student | Enrolled in CBDISCM, GEETHIC, GERIZAL; has grades from two past terms |
| `12354321` | Ana Villanueva | student | Another student with past grades |
| `12510001` | Carlos Mendoza Jr. | student | Name with a suffix |
| `20050117` | Maria Santos | faculty | Teaches CBDISCM and STSWENG (closed) |
| `20080342` | Jose Reyes | faculty | Teaches CSOPESY (online) and CSADPRG (full) |

**Demo sections:** `CSADPRG S13` is **full** (12/12) and `STSWENG S11` is **closed**. `CBDISCM` and `CCPROG3` are **Hybrid** (Thursday online).

**To change the sample data:** edit `db/tools/generate_seed.py`, run `python db/tools/generate_seed.py`, then `docker compose down -v` and `docker compose up -d --build`.

## Database

Tables, columns and relationships: see [`db/SCHEMA.md`](db/SCHEMA.md). The SQL is in `db/init.sql`.
After changing `init.sql` or replication scripts, reset both database volumes with `docker compose down -v`, then `docker compose up -d --build`.

## Progress & Upcoming Work

### Completed
- [x] Folder structure, database schema (`db/init.sql`, `db/SCHEMA.md`), Docker Compose
- [x] **Auth node (`:50051`):** Login/logout with bcrypt + JWT, token revocation table, stateless JWT fallback when Auth node is down
- [x] **Course node (`:50052`):** View available courses with modality, schedules, and seat bars
- [x] **Enrollment node (`:50053`):** Enroll in open current-term courses with atomic DB transaction (`FOR UPDATE` seat-locking), confirmation guardrail, and `requireAuth` gateway middleware
- [x] **Grades node (`:50054`):** Students view previous grades across terms; faculty view class rosters and upload grades (`0.0–4.0`)
- [x] Fault tolerance: 2-second gRPC deadlines, HTTP 503 graceful degradation, independent node recovery
- [x] **Schedule node (`:50055`) — Bonus #2:** Weekly schedule for students (enrolled classes) and faculty (classes they teach): weekly grid + class list with day, time and room
- [x] **Bonus #1:** Redundant database / persistence layer (PostgreSQL primary + streaming read replica with automatic read failover)
- [x] **Bonus #3:** Database connection pooling (`pg.Pool`, `max: 10`) across all service nodes

- [x] **UI polish:** centered login, Schedule | Room columns shared by Courses and My schedule (`course.proto` now returns each course's `meetings`), big cumulative GPA on My grades, only the term under page titles

### Upcoming
- [ ] **Enrollment replica failover:** copy `services/course-service/db.js` into `enrollment-service` and add `DATABASE_REPLICA_URL` + `SERVICE_NAME` to its block in `docker-compose.yml` (so "my enrollments" still loads when the primary DB is down)
- [ ] **Enrollment enhancement:** Drop enrolled course (`Drop` RPC + UI button)
- [ ] **More UI polish (optional):** Replace grade `datalist` with a styled `select`, add custom confirm modal, and add a live node status bar
- [ ] **Deliverables:** Multi-node demo video and architecture/fault-tolerance slides
