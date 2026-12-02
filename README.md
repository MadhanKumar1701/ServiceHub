# ServiceHub

### Local Service Booking Platform

![Java](https://img.shields.io/badge/Java-25-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2.0-6DB33F?logo=springboot&logoColor=white)
![React](https://img.shields.io/badge/React.js-18-61DAFB?logo=react&logoColor=black)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES2022-F7DF1E?logo=javascript&logoColor=black)

### 🔗 Live Demo

**▶ [https://servicehub-5azj.onrender.com/](https://servicehub-5azj.onrender.com/)**

> **Free hosting notice:** ServiceHub runs on Render's free plan. The service sleeps after a period
> of inactivity, so the first request afterwards can take up to a minute to wake it (a cold start).
> If the page seems stuck, wait a moment and reload.

ServiceHub is a full-stack marketplace where customers find local service professionals, describe
a job once, and receive competing quotations from workers who actually serve their area.

---

## Overview

Hiring a local electrician, plumber or cleaner usually means calling several numbers, repeating the
same description, and negotiating without any way to compare. ServiceHub turns that into a single
structured flow: the customer posts one request with the job details and location, only matching
workers in that trade and service area receive it, each worker sends a quotation, and the customer
compares price, experience, rating and availability before accepting exactly one.

The accepted quotation becomes a booking that both sides track through confirmation, work in
progress and completion. After completion the customer leaves a rating, and the worker's public
profile reflects real reviews only. Customers, workers and administrators get separate role-based
dashboards, and every ownership rule is enforced in the backend rather than in the browser.

Built as an academic portfolio project to demonstrate a complete, working Java Full Stack
application: Spring Boot REST APIs, Spring Security with JWT, a normalised MySQL schema, a React
single-page frontend, and automated tests against both H2 and a real MySQL instance.

---

## Key Features

### Customer

- Account registration with full address (area, village/town, city, state, PIN) and secure login.
- Create a service request with category, title, description, location, preferred date and time,
  duration, budget, urgency, distribution mode and an optional reference photo.
- Live preview of matching professionals before posting, plus **send to all matching workers** or
  **choose up to five**.
- Compare quotations side by side: worker rating, experience, price, pricing type, availability,
  estimated total and notes. The lowest quote is labelled.
- Accept one quotation; competing quotations close automatically and a booking is created.
- Track bookings through awaiting confirmation, confirmed, in progress and completed; cancel where
  the rules allow.
- Submit one review per completed booking, manage notifications and profile details.
- A private reference photo is visible only to the customer, an administrator, and the workers who
  can see that request.

### Worker

- **Administrator approval** — a newly registered professional cannot receive requests or submit
  quotations until an administrator approves the account.
- Professional profile with trade, skills, experience, description, hourly and daily rates,
  working days and hours, languages, photo and multiple service areas.
- Incoming requests matched live to the worker's category and service areas, including requests
  posted before the worker registered.
- One quotation per request: submit, update or withdraw it with price, availability and notes.
- Confirm or decline an accepted job, then start and complete the work.
- Earnings calculated from completed jobs, real ratings and reviews, availability toggle and
  service-area management.
- English/Tamil interface toggle for the worker workspace.

### Admin

- Platform overview with live counts, completed value, average rating and requests by category.
- Customer and worker directories with search and worker approval/suspension.
- Service category management (create, edit, activate or deactivate).
- Monitoring of requests, quotations, bookings and reviews.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 6, React Router 7, Axios, Context API, custom CSS, Bootstrap Icons |
| Backend | Java 25, Spring Boot 4.2.0, Spring MVC, Spring Data JPA / Hibernate, Spring Security 7 |
| Security | Stateless JWT (JJWT 0.13), BCrypt, method-level role checks, Bean Validation |
| Database | MySQL 8.0 (InnoDB, foreign keys, unique constraints, indexes) |
| API docs | Springdoc OpenAPI 3 / Swagger UI |
| Build | Maven 3.9, npm |
| Testing | JUnit 6, Mockito, MockMvc, H2 (test profile), real-MySQL API regression script |

---

## Application Workflow

```
Customer submits a service requirement
        ↓
Matching workers receive the request
        ↓
Workers submit quotations
        ↓
Customer compares and accepts a quotation
        ↓
Service booking is created
        ↓
Worker confirms and completes the service
        ↓
Customer submits a review
```

Matching is explicit, not GPS-based: a worker qualifies when their primary category matches the
request, their profile is approved and available, their account is active, and one of their service
areas matches the request city or PIN code. Newly registered professionals stay outside this pool
until an administrator approves them; until then they neither receive requests nor submit quotations. A request sent to all matching workers stays visible to
workers who become eligible later. Accepting a quotation locks the request row and unique database
constraints prevent a second booking for the same request.

---

## Project Architecture

```
React Frontend (SPA)
        ↓  REST / JSON
Spring Boot Controllers
        ↓
Service Layer (business rules, @Transactional)
        ↓
Repository Layer (Spring Data JPA)
        ↓
MySQL Database
```

A layered monolith: controllers only translate HTTP, services enforce ownership, matching and state
transitions, repositories hold the queries, and DTOs keep entities and password hashes out of API
responses. Spring Security authenticates every request with a signed JWT, applies role-based access
rules, and a central exception handler returns consistent error payloads.

---

## Project Structure

```
ServiceHub/
├── backend/
│   ├── src/main/java/com/servicehub/
│   │   ├── config/         Security, OpenAPI, web config, admin seeding
│   │   ├── controller/     Auth, requests, quotations, bookings, reviews, files, admin
│   │   ├── dto/            Request and response records
│   │   ├── entity/         JPA entities
│   │   ├── enums/          Roles, statuses, pricing and distribution types
│   │   ├── exception/      API errors and global handling
│   │   ├── mapper/         Entity → DTO mapping
│   │   ├── repository/     Spring Data repositories
│   │   ├── security/       JWT service, filter, current-user helpers
│   │   └── service/        Business logic
│   ├── src/main/resources/application.properties
│   ├── src/test/           Unit and integration tests
│   └── pom.xml
├── frontend/
│   ├── src/
│   │   ├── components/     Shared UI components
│   │   ├── context/        Auth, toast and worker-language contexts
│   │   ├── layouts/        Role-based dashboard shell
│   │   ├── pages/          Public, customer, worker, admin and shared pages
│   │   ├── services/       Axios API client
│   │   ├── styles/         Design system
│   │   └── utils/          Formatting and status helpers
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── database/
│   └── schema.sql          Structure-only MySQL schema
├── docs/
│   └── screenshots/        Application screenshots used below
├── scripts/
│   ├── demo/               Fictional demo-data seeder
│   ├── local-db/           Isolated MySQL, backend and stop helpers
│   ├── regression/         Real-MySQL API regression suite
│   └── security/           Dependency audit script
├── api-tests.http          REST Client request collection
└── README.md
```

---

## Screenshots

All screenshots were captured from the running application against the isolated MySQL database
using fictional demo accounts. No passwords, tokens, real phone numbers or personal data appear.

### Public site

![Landing page](docs/screenshots/01-landing-page.png)

![Featured professionals](docs/screenshots/06-worker-discovery.png)

### Customer

| Login | Registration |
|---|---|
| ![Customer login](docs/screenshots/02-customer-login.png) | ![Customer registration](docs/screenshots/03-customer-registration.png) |

![Customer dashboard](docs/screenshots/04-customer-dashboard.png)

![New service request](docs/screenshots/05-service-request.png)

![Quotation comparison](docs/screenshots/07-quotation-comparison.png)

![Customer bookings](docs/screenshots/08-customer-bookings.png)

### Worker

![Worker dashboard](docs/screenshots/09-worker-dashboard.png)

![Worker request inbox](docs/screenshots/10-worker-request-inbox.png)

![Submit a quotation](docs/screenshots/11-worker-quotation.png)

![Worker jobs](docs/screenshots/12-worker-bookings.png)

![Worker earnings](docs/screenshots/13-worker-earnings.png)

### Admin

![Admin dashboard](docs/screenshots/14-admin-dashboard.png)

![Worker approval](docs/screenshots/15-admin-worker-approval.png)

### Reviews

![Reviews and ratings](docs/screenshots/16-reviews-and-ratings.png)

---

## Getting Started

### Prerequisites

- **JDK 25** — `java -version` must report 25. Set `JAVA_HOME` to the JDK 25 installation.
- **Maven 3.9+** — `mvn -version`.
- **Node.js 20 or 22 LTS and npm** — `node -v`, `npm -v`. Vite 6 requires Node 18+, but
  only maintained LTS lines (20, 22, 24) are supported for this project; Node 22 LTS is used
  by the Docker build.
- **MySQL 8.0** — a local server reachable on `127.0.0.1:3306`. MySQL 8.4+ also works with
  the pinned Connector/J version.

### 1. Create the database

```cmd
mysql -u root -p
```

```sql
CREATE DATABASE servicehub_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- Dedicated application user: the backend never needs root.
CREATE USER 'servicehub_app'@'localhost' IDENTIFIED BY 'your-database-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
  ON servicehub_db.* TO 'servicehub_app'@'localhost';
FLUSH PRIVILEGES;
```

Use `'servicehub_app'@'%'` instead of `'servicehub_app'@'localhost'` when the database is on a
separate host, and restrict the host pattern to the application's real address in production.

`database/schema.sql` can also create the tables for an empty database if you prefer a fixed
schema over Hibernate's startup update.

### 2. Set environment variables (Windows CMD)

Use a dedicated database user rather than `root`, and generate a random JWT secret:

```cmd
set DB_URL=jdbc:mysql://127.0.0.1:3306/servicehub_db
set DB_USERNAME=servicehub_app
set DB_PASSWORD=your-database-password
set JWT_SECRET=replace-with-at-least-32-random-characters
set ADMIN_EMAIL=admin@example.com
set ADMIN_PASSWORD=change-this-admin-password
```

Optional:

```cmd
set SERVER_PORT=8080
set JWT_EXPIRATION_MS=3600000
set CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
set UPLOAD_DIR=uploads
set PRIVATE_UPLOAD_DIR=uploads-private
```

The backend refuses to start without `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and `JWT_SECRET`.
The admin account is created only when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set; there is no
public admin registration.

### 3. Start the backend

```cmd
cd backend
mvn clean test
mvn package
java -jar target\servicehub-backend-1.0.0.jar
```

### 4. Start the frontend

Open a second terminal:

```cmd
cd frontend
npm install
npm run dev
```

If the API does not run on the default port, create `frontend\.env` with:

```
VITE_API_BASE_URL=http://localhost:8081/api
```

### 5. Local URLs

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8080/api |
| Swagger UI | http://localhost:8080/swagger-ui/index.html |
| OpenAPI JSON | http://localhost:8080/v3/api-docs |

### 6. Run the automated tests

```cmd
cd backend
mvn clean test
```

```cmd
cd frontend
npm run build
```

With the backend running, the real-MySQL API suite can be executed from the project root:

```cmd
node scripts\regression\api-regression.mjs
```

### Optional: isolated local database

`scripts\local-db\` starts its own MySQL instance on port **3307** with a separate data directory,
so a shared machine's existing MySQL service is never touched:

```cmd
scripts\local-db\start-local-mysql.cmd
scripts\local-db\run-backend.cmd
scripts\local-db\stop-local-mysql.cmd
```

### Demo data

Fictional demo accounts (one customer, seven approved workers) and a small set of requests,
quotations, bookings and a review can be seeded with:

```cmd
node scripts\demo\seed-demo-data.mjs
```

The script talks to the API at `API_BASE` (default `http://localhost:8080/api`) and needs
administrator credentials to create the fictional accounts and their approved profiles. Against a
remote deployment, pass those credentials through environment variables instead of the ignored
local file:

```cmd
set API_BASE=https://your-service.onrender.com/api
set ADMIN_EMAIL=your-temporary-admin-email
set ADMIN_PASSWORD=your-temporary-admin-password
node scripts\demo\seed-demo-data.mjs
```

Remove the administrator variables afterwards. The project itself never stores these values.

### Production build (single origin)

To serve the built React app from Spring Boot instead of Vite, build the frontend first and package
it into the jar:

```cmd
cd frontend
npm run build
cd ..\backend
mvn -Pfrontend-bundle -DskipTests package
java -jar target\servicehub-backend-1.0.0.jar
```

In that build the browser requests `/api/...` on the same origin, and any React route served by the
backend falls back to `index.html` so a page refresh works. `/api/**`, `/uploads/**`, the private
image route and Swagger are untouched by that fallback.

### Deployment (Render free + TiDB Cloud Starter)

**Status: deployed and live.** ServiceHub is running on Render's free tier with a TiDB Cloud Starter
database: [https://servicehub-5azj.onrender.com/](https://servicehub-5azj.onrender.com/).

The repository ships `Dockerfile`, `.dockerignore` and `render.yaml`. The container builds the
frontend with Node 22, packages it into the Java 25 jar, and runs the JRE as a non-root user on the
port Render provides through `PORT`. `render.yaml` uses the **free** plan and the health check
`/api/health`; free services sleep when idle and cold-start on the next request.

Set these variables in the Render dashboard (never in the repository):

| Variable | Purpose |
|---|---|
| `DB_URL` | `jdbc:mysql://HOST:4000/DATABASE?sslMode=VERIFY_IDENTITY` for TiDB Cloud Starter |
| `DB_USERNAME` | Database user |
| `DB_PASSWORD` | Database password |
| `JWT_SECRET` | Generated by Render (`generateValue: true`) |
| `TRUST_FORWARDED_HEADERS` | `true` behind the Render proxy |
| `DB_POOL_MAX` / `DB_POOL_MIN` | `8` / `2` |
| `TOMCAT_MAX_THREADS` | `20` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Only while seeding demo data, then remove them |

The public demo should use fictional data only. Registration is open, so visitors can create their
own customer or worker account; no shared password and no administrator credentials are published.
The private request-image route, upload validation and JWT rules are unchanged by deployment.

#### Verified against TiDB Cloud Starter

The application was tested end to end against TiDB Cloud Starter 8.5.3: JDBC over TLS 1.3 with
`sslMode=VERIFY_IDENTITY`, all 10 tables created by Hibernate on an empty schema, and the 103-check
API regression plus 8 concurrency checks passing. Three TiDB-specific notes:

- **Row locks** — Hibernate's JPQL pessimistic lock emits MySQL 8's `FOR UPDATE OF alias`, which TiDB
  parses as a table name. `ServiceRequestRepository.findByIdForUpdate` therefore uses native
  `SELECT ... FOR UPDATE`, which works on both MySQL 8 and TiDB.
- **Constraints** — TiDB 8.5.3 enforces the foreign keys Hibernate creates, and the unique
  constraints remain the final guard against a double booking under concurrency.
- **Cold start** — the first start against an empty TiDB database takes about 45 seconds for schema
  creation; later starts take about 17 seconds. Render only passes the health check once the port is
  bound, which happens after the datasource is ready.

TiDB Cloud Starter reports request-unit consumption in its console only, not through SQL. The demo
dataset uses well under 1 MB of the 5 GiB allowance; keep the spending limit at $0 and check the
console after any large seeding run.

---

## Automated Testing

Verified results for this revision:

- **53 backend tests** — `mvn clean test` → 53 run, 0 failures, 0 errors.
- **103 API checks** — `scripts/regression/api-regression.mjs` against the production jar and a real
  MySQL 8.0 instance → 103 passed, 0 failed.
- **TiDB Cloud Starter compatibility** — the same 103 checks plus 8 concurrency checks passed against
  TiDB 8.5.3 over TLS 1.3 with `sslMode=VERIFY_IDENTITY`. Hibernate created all 10 tables, and primary
  keys, foreign keys and unique constraints were verified against the cloud database.
- **Frontend production build** — `npm run build` succeeds.

Coverage of the suite includes registration and login, BCrypt hashing, duplicate email and phone
handling, matching rules, late-registering workers, selected-worker distribution, quotation
acceptance and row locking, the full booking lifecycle, review rules, worker approval and
suspension, DTO privacy, JWT expiry and signature checks, rate limiting, upload validation and
quotas, admin authorization, and private request-image access (anonymous `401`, unrelated customer
`403`, owner and eligible worker `200`).

These numbers describe the executed checks, not a statement of code coverage.

---

## Current Status

ServiceHub is an academic portfolio project and a working reference implementation. It is deployed
and live on Render (free tier) with a TiDB Cloud Starter database at
[https://servicehub-5azj.onrender.com/](https://servicehub-5azj.onrender.com/), and manual testing of
the live application is complete. Every flow shown in the screenshots is functional against a real
MySQL-compatible database, and the API is covered by automated unit, integration and end-to-end
regression checks.

Known limitations, kept deliberately in scope for a portfolio project:

- **JWT sessions** — tokens are stored in `localStorage` for one hour. There is no refresh token and
  no server-side revocation list, so logout removes the token client-side but a copied token stays
  valid until it expires. Production would use HttpOnly cookies with rotation and revocation.
- **File storage** — uploaded images live on the local filesystem. Request reference photos are
  access-controlled through the API, but object storage with signed URLs would be the deployment
  choice.
- **Database schema** — Hibernate `ddl-auto=update` creates and alters tables; it does not drop
  stale columns or rewrite constraints. A production project should adopt reviewed migrations
  (for example Flyway).
- **Rate limiting** — fixed windows are held in memory per application instance, so counters reset
  on restart and are not shared between instances. Behind a hosting proxy the client address is read
  from the last forwarded hop, but only when the socket peer is private/loopback and
  `TRUST_FORWARDED_HEADERS=true`; clients sharing one NAT address share a bucket.
- **Scale** — lists are loaded in full rather than paginated, and notifications use polling rather
  than WebSockets.
- **Payments** — out of scope; accepted quotation amounts are tracked but no payment is processed.
- **Deployment** — the repository contains a single-container production setup (Dockerfile, Render
  Blueprint, same-origin SPA serving) and the application is deployed on Render's free tier against
  TiDB Cloud Starter. Because the free tier sleeps when idle, the first visit after inactivity can
  take up to a minute to load.
- **Uploads on ephemeral hosting** — free hosting uses a disposable filesystem. Uploaded images
  survive for the life of the instance and disappear on restart; the API then answers `404` for a
  missing image and the UI keeps working. Durable object storage would be the production fix.

---

## Project Owner

**Madhan Kumar**

B.Tech Information Technology
Java Full Stack Developer

- GitHub: [MadhanKumar1701](https://github.com/MadhanKumar1701)
- LinkedIn: [Madhan Kumar](https://www.linkedin.com/in/madhan-kumar17)

© 2026 Madhan Kumar. This repository is shared for portfolio and learning purposes; no open-source
licence is granted.
