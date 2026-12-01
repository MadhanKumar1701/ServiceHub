# ServiceHub — Local Workforce Discovery & Quotation Marketplace

ServiceHub connects customers with trusted local professionals. A customer describes a job once;
only workers in the same service category **and** a matching service location receive it. Those
workers send quotations, the customer compares them, exactly one is accepted, and the resulting
booking moves through a controlled lifecycle to completion and review.

Built as a final-year engineering project and for Java Full-Stack interviews.

---

## 1. Features

### Customer
- Registration with full address (village / town / city / state / PIN), secure login.
- Create service requests with category, description, location, preferred date/time, duration,
  budget, urgency, optional reference image and distribution mode.
- Automatic suggestions of available professionals who serve the customer's saved city/PIN.
- Live preview of matching workers **before** posting (category + city/PIN).
- Send to all matching workers or select up to five.
- Compare quotations (worker, rating, experience, price, pricing type, availability, notes).
- Accept exactly one quotation; competing quotations close automatically.
- Track bookings: awaiting confirmation → confirmed → in progress → completed.
- Cancel eligible bookings, submit one review per completed booking.
- Notifications, profile editing, password change.

### Worker
- Professional registration: trade, skills, experience, description, hourly/daily rates,
  working days/hours, languages, photo and multiple service areas.
- Incoming requests matched live to the worker's category and service areas, including work posted before the worker registered.
- Submit/update/withdraw one quotation per request.
- Confirm or decline selected jobs, start and complete work.
- Earnings from completed jobs, real rating/review summary, availability and service area editor.

### Admin
- Platform overview with live counts, completed value, category breakdown.
- Customer and worker directories; approve or suspend worker profiles.
- Service category management (create, edit, activate/deactivate).
- Request, quotation, booking and review monitoring.

### Cross-cutting
- Stateless JWT authentication, BCrypt password hashing, role-based authorization.
- Ownership validation in the service layer (never trust client IDs).
- Database-backed notifications with unread count and mark-as-read.
- MySQl row lock + unique constraints prevent double booking.
- Bean Validation, centralized exception handling with consistent error payloads.
- Swagger / OpenAPI documentation.

---

## 2. Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 6, React Router 6, Axios, Context API, custom CSS, Bootstrap Icons |
| Backend | Java 21, Spring Boot 3.4, Spring Web, Spring Data JPA/Hibernate, Spring Security, JWT (jjwt 0.12), BCrypt, Bean Validation, Lombok, Springdoc OpenAPI |
| Database | MySQL 8.x (InnoDB, foreign keys, unique constraints, indexes) |
| Build | Maven, npm |
| Tests | JUnit 5, Mockito, MockMvc, H2 (test profile) |

No TypeScript, Tailwind, Docker, Kafka, Redis, WebSockets or AI/ML is used.

---

## 3. Architecture

Monolithic layered architecture:

```
HTTP → Controller → Service (business rules, @Transactional) → Repository (Spring Data JPA) → MySQL
                        ↕
                  DTO / Mapper (entities never leave the API)
```

- Controllers only translate HTTP.
- Services enforce ownership, matching, state transitions and transactions.
- Repositories encapsulate queries (including the matching query and pessimistic lock).
- DTOs and `DtoMapper` keep passwords and lazy JPA relations out of responses.
- `@RestControllerAdvice` centralizes errors.

### Folder structure

```
ServiceHub/
├── backend/
│   ├── src/main/java/com/servicehub/
│   │   ├── config/        SecurityConfig, OpenApiConfig, WebConfig, DataSeeder
│   │   ├── controller/    Auth, public workers, worker account, requests, quotations,
│   │   │                  bookings, reviews, notifications, files, admin
│   │   ├── dto/           Request/response records
│   │   ├── entity/        User, WorkerProfile, ServiceCategory, WorkerServiceArea,
│   │   │                  ServiceRequest, RequestRecipient, Quotation, Booking,
│   │   │                  Review, Notification
│   │   ├── enums/         Role, RequestStatus, QuotationStatus, BookingStatus,
│   │   │                  PricingType, DistributionMode, Urgency
│   │   ├── exception/     ApiException, ApiError, GlobalExceptionHandler
│   │   ├── mapper/        DtoMapper
│   │   ├── repository/    Spring Data JPA repositories
│   │   ├── security/      JwtService, JWT filter, entry point, CurrentUserService
│   │   ├── service/       Auth, Worker, Category, Request, Quotation, Booking,
│   │   │                  Review, Notification, Admin, FileStorage
│   │   └── util/          (reserved)
│   ├── src/main/resources/application.properties
│   ├── src/test/          Unit tests + full marketplace integration test
│   └── pom.xml
├── frontend/
│   ├── src/
│   │   ├── components/    Navbar, Footer, ProtectedRoute, Modal, StatusBadge, ...
│   │   ├── context/       AuthContext, ToastContext
│   │   ├── hooks/         useApi
│   │   ├── layouts/       DashboardLayout (role-based sidebar)
│   │   ├── pages/         public, customer, worker, admin, shared
│   │   ├── services/      Axios client
│   │   ├── styles/        global.css design system
│   │   ├── utils/         formatting/status helpers
│   │   ├── App.jsx        routes
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── database/
│   └── schema.sql         Generated schema of the current tables
├── api-tests.http         VS Code REST Client requests
├── .gitignore
└── README.md
```

---

## 4. Database

Database name: **`servicehub_db`** (never modify the unrelated `travigo` database).

Tables created by Hibernate (`ddl-auto=update`, existing data is never dropped):

| Table | Purpose |
|---|---|
| `users` | All accounts; unique email, role, address, BCrypt password |
| `worker_profiles` | One per worker, primary category, rates, availability, rating summary |
| `service_categories` | Service catalogue managed by admins |
| `worker_service_areas` | Many serviceable locations per worker |
| `service_requests` | Customer requests with status lifecycle |
| `request_recipients` | Which workers received a request (unique request + worker) |
| `quotations` | One quotation per worker per request (unique constraint) |
| `bookings` | One booking per request and per quotation (unique constraints) |
| `reviews` | One review per completed booking |
| `notifications` | Per-user notifications |

Key rules enforced in the database as well as the service layer:
unique `users.email`, unique `worker_profiles.user_id`, unique
`(request_id, worker_id)` on quotations and recipients, unique `bookings.request_id` and
`bookings.quotation_id`, unique `reviews.booking_id`, foreign keys and indexes on status/city.

### Existing local data

This workspace previously contained an older ServiceHub schema. Its transactional tables were
preserved as `legacy_categories`, `legacy_service_offers`, `legacy_service_requests`,
`legacy_quotations` and `legacy_bookings`. Existing accounts and worker profiles were migrated
into the new schema, and a full SQL backup was written to `.tools/servicehub_db_backup.sql`
(git-ignored). Do not commit that backup — it contains password hashes.

---

## 5. Environment variables and secrets

`backend/src/main/resources/application.properties` reads environment variables and defaults to
the **local** Spring profile. Local secrets live in
`backend/src/main/resources/application-local.properties`, which is **git-ignored**.
A committed template is available at `application-local.properties.example`.

| Variable | Purpose |
|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | MySQL connection |
| `JWT_SECRET` | Signing key, at least 32 characters (64+ recommended) |
| `JWT_EXPIRATION_MS` | Token lifetime, default 24 hours |
| `CORS_ALLOWED_ORIGINS` | Comma-separated frontend origins |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Initial admin, created once when configured |
| `UPLOAD_DIR` | Local image upload directory |
| `SERVER_PORT` | Backend port, default 8080 |
| `VITE_API_BASE_URL` | Frontend API base URL (default `http://localhost:8080/api`) |

Never commit `application-local.properties`, `.env`, JWT secrets, tokens or database passwords.

---

## 6. Running the project

### Prerequisites
- MySQL 8 running on `127.0.0.1:3306`, database `servicehub_db` created.
- JDK 21+.
- Maven 3.9+ (`mvn`) — on this machine a portable Maven lives in `.tools/apache-maven-3.9.9`
  (git-ignored) and can be used as `../.tools/apache-maven-3.9.9/bin/mvn`.
- Node.js 18+ and npm.

### Create the database (one time)

```sql
CREATE DATABASE IF NOT EXISTS servicehub_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

Hibernate creates/updates all tables on startup. `database/schema.sql` contains the current
schema for MySQL Workbench reference.

### Isolated development database (recommended on a shared machine)

Instead of using the machine-wide `MySQL80` instance, ServiceHub can run against its own
MySQL instance on `127.0.0.1:3307` with a separate data directory (`.localdb/`, git-ignored).
It never touches the 3306 service or any other project's database.

```cmd
scripts\local-db\start-local-mysql.cmd    :: start 127.0.0.1:3307
scripts\local-db\stop-local-mysql.cmd     :: graceful shutdown
```

The instance uses database `servicehub_demo` and a dedicated least-privilege user
(`servicehub_app`, rights on `servicehub_demo.*` only). Connection values are kept in the
git-ignored `.localdb/servicehub.env` (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`) and are read
by Spring from the environment, so no password belongs in a tracked file. Full details:
[`scripts/local-db/README.md`](scripts/local-db/README.md).

### Configure local secrets

```bash
cd backend/src/main/resources
cp application-local.properties.example application-local.properties
# edit: MySQL password, a long random JWT secret, initial admin email/password
```

### Backend

```bash
cd backend
mvn clean test          # 33 automated tests
mvn package             # executable jar
mvn spring-boot:run     # development (local profile is the default)
# or:
java -jar target/servicehub-backend-1.0.0.jar
```

Backend: `http://localhost:8080`
Swagger UI: `http://localhost:8080/swagger-ui/index.html`
OpenAPI JSON: `http://localhost:8080/v3/api-docs`

The initial admin is created on first startup only if `ADMIN_EMAIL` and `ADMIN_PASSWORD`
are configured. Public admin registration does not exist.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend: `http://localhost:5173`

Production build:

```bash
npm run build
npm run preview
```

If port 8080 is taken, start the backend with `SERVER_PORT=8081` and set
`VITE_API_BASE_URL=http://localhost:8081/api` in `frontend/.env`.

---

## 7. API overview

All endpoints are under `/api`. Full interactive documentation is in Swagger.

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register/customer`, `POST /auth/register/worker`, `POST /auth/login`, `GET /auth/me`, `PUT /auth/me`, `PUT /auth/me/password` |
| Categories | `GET /categories` (public) |
| Public workers | `GET /workers`, `GET /workers/search?q=`, `GET /workers/suggestions?city=&pincode=&limit=`, `GET /workers/id/{id}` |
| Worker account | `GET/PUT /workers/profile`, `PUT /workers/availability`, `GET/POST/DELETE /workers/service-areas`, `GET /workers/dashboard` |
| Requests | `POST /requests`, `GET /requests/my`, `GET /requests/matching`, `GET /requests/inbox`, `GET /requests/{id}`, `GET /requests/{id}/recipients`, `PUT /requests/{id}/cancel` |
| Quotations | `POST /quotations`, `GET /quotations/my`, `GET /quotations/request/{id}`, `GET/PUT/DELETE /quotations/{id}`, `POST /quotations/{id}/accept` |
| Bookings | `GET /bookings/my`, `GET /bookings/{id}`, `POST /bookings/{id}/confirm`, `/reject`, `/start`, `/complete`, `/cancel` |
| Reviews | `POST /reviews`, `GET /reviews/my`, `GET /reviews/worker`, `GET /reviews/worker/{workerId}` |
| Notifications | `GET /notifications`, `GET /notifications/unread-count`, `PUT /notifications/{id}/read`, `PUT /notifications/read-all` |
| Files | `POST /files/upload` (multipart `file`) |
| Admin | `GET /admin/dashboard`, `/customers`, `/workers`, `/categories`, `/requests`, `/quotations`, `/bookings`, `/reviews`; `PUT /admin/workers/{id}/approval?approved=`; `POST/PUT /admin/categories` |

Use `Authorization: Bearer <token>` for protected endpoints. `api-tests.http` contains a runnable
request collection for VS Code's REST Client.

---

## 8. Worker matching rules

A worker is eligible for a request when **all** are true:

1. The worker's primary category equals the request category.
2. The worker profile is approved and marked available.
3. The user account is active.
4. A `worker_service_areas` row matches the request city (case-insensitive) **or** the same
   PIN code when both are present.

No GPS or invented distance calculation is used. Locations are explicit city/area/PIN values.

Matching is live, not frozen at posting time. Open `ALL_MATCHING` requests appear in the inbox
of every worker who matches now, including a worker who registered, became available, or added
that service area after the request was posted. When such a worker quotes, they are attached to
the request as a recipient automatically. Requests distributed with `SELECTED` remain visible
only to the chosen workers.

Customer-facing suggestions use the same location rule: `GET /api/workers/suggestions` returns
available professionals serving the customer's city/PIN across categories, and the request form
prefills the customer's saved address.

Example: a Cleaning request in Hosur reaches cleaners whose service area is Hosur. An
electrician in Hosur and a cleaner in Chennai are excluded.

---

## 9. Booking rules

- Accepting a quotation verifies request ownership, request state and quotation state.
- The request row is locked (`SELECT ... FOR UPDATE`) and bookings have unique constraints,
  so two tabs/requests cannot create two bookings.
- All competing pending quotations are closed; exactly one becomes `ACCEPTED`.
- Booking lifecycle: `AWAITING_WORKER_CONFIRMATION → CONFIRMED → IN_PROGRESS → COMPLETED`.
- Only the assigned worker can confirm/reject/start/complete.
- Rejection by the worker closes the request; the customer can post a new request.
- Cancelled/completed bookings cannot restart.
- A review requires a `COMPLETED` booking owned by that customer, once only.
- Worker rating is recalculated from real reviews.

---

## 10. Testing

Backend (JUnit 5 + Mockito + H2):

```bash
cd backend
mvn clean test
```

Current result: **33 tests, 0 failures, 0 errors**.

- `AuthServiceTest` — registration, BCrypt hashing, duplicate email, duplicate phone, password
  mismatch, login failure/success, worker profile + de-duplicated service areas, no admin
  self-registration.
- `QuotationServiceTest` — duplicate quote, non-recipient, unavailable worker, hourly estimate,
  acceptance closes competitors and creates one booking, ownership and state checks.
- `BookingServiceTest` — confirm/reject/start/complete/cancel, invalid transitions, wrong worker.
- `MarketplaceFlowIntegrationTest` — full HTTP flow on H2 (registration → matching → quotations
  → acceptance → confirmation → start → completion → review), cross-role security, duplicate
  acceptance, admin authorization, invalid login/validation, a late-registration test
  proving that a worker who joins after a request is posted still sees and can quote it, and a
  SELECTED-distribution test proving that only the chosen worker is notified and can quote; a
  suspended-worker public-profile test and clean 400/405 handling for malformed parameters and
  non-image uploads.
- `QuotationServiceTest` also covers selected-only and category/service-area eligibility rules.

Frontend:

```bash
cd frontend
npm run build
```

Result: production build succeeds.

Manual verification (performed against MySQL with the real backend and Vite server):
categories load, Swagger UI loads, admin login issues a JWT, protected admin data is returned,
worker directory returns migrated profiles, worker registration succeeds from the browser form,
a complete customer→worker→quotation→booking→review flow succeeds, an open request is visible
to a worker who registered after it was posted, and the customer dashboard renders automatic
location-matched suggestions with a prefilled request form.

---

## 11. Demo workflow

1. Start MySQL, backend and frontend.
2. Log in as admin and keep a worker profile approved.
3. Register a customer (e.g. Madhan) and a worker (e.g. Shivam, Cleaning, service area Hosur).
4. As the customer, create a Cleaning request in Hosur.
5. The worker sees the request under **Incoming requests**, opens it and submits a quotation.
6. The customer opens the request, compares quotations and accepts one.
7. The worker confirms the booking, then starts and completes it.
8. The customer leaves a rating and review.
9. Both dashboards and the admin overview reflect the real data.

---

## 12. Security notes

- Passwords hashed with BCrypt; never returned by the API.
- JWT is signed with an HMAC key from configuration; expired/invalid tokens get `401`.
- Role checks with `@PreAuthorize` plus service-layer ownership checks (customer, worker, admin).
- Admin endpoints are restricted to `ADMIN`; admin registration is not public.
- CORS restricted to configured frontend origins.
- Uploads limited to verified JPEG/PNG/GIF/WebP signatures (5 MB, random filename); the
  browser-supplied content type and filename are not trusted.
- Phone numbers are unique and duplicate phone registration returns a clear `409` message.
- Suspended or inactive workers are excluded from public profile responses.
- Bean Validation on every request DTO.
- Central error handling never leaks stack traces or SQL details.

---

## 13. Known limitations

- Payments are out of scope; amounts are the accepted quotation totals only.
- Matching is city/PIN based, not GPS distance.
- Image uploads are stored on the local filesystem; a deployment should move them to object storage.
- Lists are loaded in full (no server-side pagination); suitable for project scale.
- A worker who declines a confirmed request closes that request; the customer posts a new one
  rather than re-opening competing quotations.
- Categories are deactivated rather than deleted, to preserve historical data.
- Notifications use polling; no WebSockets by design.
- The old local schema's transactional rows are preserved in `legacy_*` tables and are not shown
  in the new dashboards.
