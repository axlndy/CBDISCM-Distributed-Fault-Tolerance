# CBDISCM: Distributed Fault-Tolerant Online Enrollment System

An online enrollment system split across multiple nodes. Each feature runs on its own node and the nodes talk to each other over **gRPC**. If one node goes down, only its feature stops working; the rest of the app keeps running.

**Stack:** React (Vite) · Node.js + Express · gRPC (`@grpc/grpc-js`) · PostgreSQL · Docker Compose

## Architecture

```
Browser (React)
   │  fetch / JSON
   ▼
VIEW NODE  (React + Express gateway)          :4000
   │  gRPC
   ├──► AUTH NODE        (login / JWT)         :50051   (coming next)
   ├──► COURSE NODE      (view courses)        :50052   ✅ done
   ├──► ENROLLMENT NODE  (enroll)              :50053   (coming next)
   └──► GRADES NODE      (view / upload)       :50054   (coming next)
                 │  SQL (connection pool)
                 ▼
           DATABASE NODE (PostgreSQL)          :5432
```

### Where the MVC is

| Part | Folder |
|---|---|
| **View** | `view-node/` only: React pages (`client/`) plus a small Express server (`server/`) that forwards requests over gRPC. No business logic. |
| **Controller** | `services/*/controllers/`, on the separate service nodes (the actual logic) |
| **Model** | `services/*/models/`, on the separate service nodes (SQL queries to PostgreSQL) |

The View is a node on its own, and the controllers/API live on separate nodes, connected by gRPC.

Request flow: React page → View node route → **gRPC** → service controller → model → PostgreSQL

## Folder structure

```
proto/                    gRPC contracts shared by all nodes (.proto files)
db/init.sql               tables + sample data (runs automatically in Docker)
view-node/
  client/                 React app (View)
  server/                 Express: serves React, forwards /api requests over gRPC (no logic)
  Dockerfile
services/
  auth-service/           Auth node (to do)
  course-service/         Course node: gRPC server + controllers + models + pg.Pool
  enrollment-service/     Enrollment node (to do)
  grades-service/         Grades node (to do)
docker-compose.yml        starts every node with one command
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

Make sure **Docker Desktop is open and running**, then:

```bash
docker compose up -d --build
```

The first run takes a few minutes (it downloads and builds everything). When it's done you should see all containers as `Started` / `Healthy`.

### 4. Open the app

Go to **http://localhost:4000**. You should see the course list.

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
| See one node's logs | `docker compose logs -f course-service` (Ctrl+C stops viewing only) |
| Stop one node (fault test) | `docker compose stop course-service` |
| Start it again | `docker compose start course-service` |
| Stop everything | `docker compose down` |
| Reset the database (re-runs `db/init.sql`) | `docker compose down -v` then `docker compose up -d --build` |

### Getting your groupmates' latest changes

```bash
git pull
docker compose up -d --build
```

If someone changed `db/init.sql`, also reset the database (`docker compose down -v`) or the new tables/data won't appear.

### Troubleshooting

- **`no configuration file provided: not found`**: you're in the wrong folder. `cd` into the project folder first.
- **`error during connect` / `cannot connect to the Docker daemon`**: Docker Desktop isn't running. Open it and wait for "Engine running".
- **`port is already allocated`**: something else is using port 4000, 5432 or 50052 (often a local PostgreSQL install on 5432). Stop that program, or change the left-side port in `docker-compose.yml` (e.g. `"5433:5432"`).
- **Page loads but says "unavailable"**: check `docker compose ps`. If a node isn't running, start it and check its logs.
- **Pressing Ctrl+C stopped everything**: that only happens without `-d`. Use `docker compose up -d`.

## How to run (detailed)

### Option A: Docker (recommended)

Requirements: Docker Desktop running.

```bash
docker compose up --build
```

Open **http://localhost:4000**.

Stop everything with `docker compose down`. To wipe the database and re-run `init.sql`: `docker compose down -v`.

### Option B: Without Docker (one terminal per node)

Requirements: Node.js 20+, and a PostgreSQL database (local install or Supabase).

1. Create the tables: run `db/init.sql` on your database (pgAdmin, DBeaver, or the Supabase SQL editor).
2. **Course node**
   ```bash
   cd services/course-service
   copy .env.example .env      # Windows (use cp on Mac/Linux), then edit DATABASE_URL
   npm install
   npm start
   ```
3. **View node, gateway**
   ```bash
   cd view-node/server
   copy .env.example .env
   npm install
   npm start
   ```
4. **View node, React (development mode with hot reload)**
   ```bash
   cd view-node/client
   npm install
   npm run dev
   ```
   Open **http://localhost:5173**. (Or run `npm run build` once and open http://localhost:4000.)

## UI (View node)

### Preview the whole UI without the backend (mock mode)

The pages for login, enrolling and grades can be viewed before the Auth, Enrollment and Grades nodes exist. Mock mode uses fake data inside the browser.

```bash
cd view-node/client
npm install
npm run dev:mock
```

Open **http://localhost:5173** and log in with `12012345` (student) or `10000001` (faculty), password `password`. Mock data resets on refresh.

Normal mode (`npm run dev`, or Docker) calls the real nodes, so login only works once the Auth node is built.

### API the pages expect

Each file in `view-node/client/src/api/` lists the exact endpoints and data its page uses (`auth.js`, `courses.js`, `enrollments.js`, `grades.js`). Backend people: match those shapes in your routes and `.proto` files.

### Design rules

Simple style: green top bar (La Salle green `#00703C`), light gray page, white tables. Everything is in `view-node/client/src/styles.css`. Reuse the existing classes and components (`PageHeader`, `ServiceDown`, `SeatsBar`) instead of adding new styles, so every page looks the same.

## Fault tolerance test

With everything running in Docker:

```bash
docker compose stop course-service    # "kill" the Course node
```

Refresh the Courses page: it shows **"Course service is currently unavailable"** while the rest of the app keeps working.

```bash
docker compose start course-service   # bring it back
```

Click **Try again** and the courses come back. No restart of the View node is needed.

How it works:
- Every gRPC call from the gateway has a **2-second deadline** (`view-node/server/grpc-clients/callService.js`).
- If a node is down, gRPC returns `UNAVAILABLE` / `DEADLINE_EXCEEDED`. The gateway turns that into an HTTP **503** for that feature only.
- The React page shows a "feature unavailable" box instead of crashing.
- The View node has no hard dependency on any service, so it starts and runs even if every other node is off.

## Running on separate laptops / VMs

Each node folder can run on its own machine. On the View node, point to the other machines' IP addresses in `view-node/server/.env`:

```
COURSE_SERVICE_URL=192.168.1.23:50052
```

All machines must be on the same network, and the gRPC ports (50051–50054) must be allowed through the firewall.

## Sample accounts (passwords get set when the Auth node is added)

| ID number | Name | Role |
|---|---|---|
| 10000001 | Maria Cruz Santos | faculty |
| 10000002 | Jose Lim Reyes | faculty |
| 12012345 | Juan Santos Dela Cruz | student |
| 12054321 | Ana Villanueva | student |
| 12100001 | Carlos Garcia Mendoza Jr. | student |

Current term: **AY 2026-2027, Term 1**. Juan and Carlos are enrolled in CBDISCM S11; Juan and Ana have grades from two past terms.

## Database

Tables, columns and relationships: see [`db/SCHEMA.md`](db/SCHEMA.md). The SQL is in `db/init.sql`.
After changing `init.sql`, reset the database with `docker compose down -v`, then `docker compose up -d --build`.

## Progress

- [x] Folder structure, database tables, Docker Compose
- [x] View available courses (Course node)
- [x] Fault tolerance: node-down handling with deadlines and 503s
- [x] Bonus: database connection pooling (`pg.Pool`, `max: 10`)
- [ ] Login/logout with JWT (Auth node)
- [ ] Enroll in open courses (Enrollment node)
- [ ] View previous grades / faculty upload grades (Grades node)
- [ ] Bonus: redundant database (PostgreSQL primary + replica)
