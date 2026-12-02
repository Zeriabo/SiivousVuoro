# SiivousVuoro

SiivousVuoro is a functional, shift planning application for a Finnish cleaning company's daily workforce and shift planning. It uses entirely fictional people, locations, and contact details and has no connections to real business systems.

The interface is in Finnish. Supervisors can manage employees and locations, schedule daily cleaning shifts, inspect availability, and resolve assignment conflicts with backend-provided alternative employees. The standout feature is **sickness management**: when an employee calls in sick, the system identifies affected shifts and suggests suitable replacement candidates.

## Features

- Finnish, responsive SaaS dashboard with desktop sidebar and mobile navigation
- Employee CRUD, availability changes, search, filtering, and detail views
- Cleaning-location CRUD with required skills and default working hours
- Daily shift board with date, employee, and location filters
- Shift creation, assignment, editing, and cancellation
- **Sickness workflow**: mark employees unavailable, see affected shifts, get replacement suggestions
- Date-based availability view
- Loading, empty, validation, and request-error states
- Destructive-action confirmation dialogs and success/error toasts
- Persistent SQLite database with Prisma migrations and deterministic seed
- REST API validation with Zod and centralized Finnish error responses
- Scheduling conflict detection with conflict details and available alternatives

## Directory Structure

```text
siivousvuoro/
├── backend/              Node.js, Express, TypeScript, Prisma, SQLite, Zod
│   ├── src/
│   │   ├── routes/       REST route definitions
│   │   ├── controllers/  Request validation and HTTP response handling
│   │   ├── services/     Business logic (scheduling, sickness, availability)
│   │   ├── middleware/   Error handling
│   │   ├── utils/        Serialization and utilities
│   │   └── lib/          Prisma and error types
│   ├── prisma/
│   │   ├── schema.prisma Database schema
│   │   └── seed.ts       Demo data seeding
│   └── tests/            Vitest + Supertest API tests
│
├── frontend/             React, TypeScript, Vite, Tailwind CSS
│   ├── src/
│   │   ├── components/   Reusable UI components
│   │   ├── pages/        Route pages
│   │   ├── services/     Typed API client
│   │   ├── types/        Shared TypeScript types
│   │   └── test/         React Testing Library tests
│   └── vite.config.ts
│
├── README.md
└── package.json
```

## Technology

This repository uses npm workspaces with one backend and one frontend:

- **Backend**: Node.js, Express, TypeScript, Prisma, SQLite, Zod
- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Lucide, React Router, TanStack Query
- **Testing**: Vitest (backend), Vitest + React Testing Library (frontend), Supertest (API)

## Architecture

### Backend

- **Routes** define the public REST contract.
- **Controllers** validate requests with Zod and select HTTP response codes.
- **Services** contain application operations and scheduling business rules.
- **Repositories** isolate Prisma data access.
- **Prisma/SQLite** persist employees, locations, shifts, and dated availability.
- **Error middleware** translates known exceptions, Prisma errors, and Zod failures into consistent JSON.

The scheduling service is the single authority for assignment eligibility. It:

1. verifies the employee exists and is active;
2. verifies every skill required by the selected location is present;
3. checks dated availability;
4. validates that the end time follows the start time;
5. finds active shifts with the strict overlap rule: `newStart < existingEnd && newEnd > existingStart`;
6. ignores cancelled shifts;
7. excludes the shift being edited; and
8. returns eligible alternatives when an overlap is detected.

Because the comparison is strict, a shift beginning exactly when another ends is valid.

### Frontend

The UI is organized into route pages, reusable UI primitives, a typed API client, and TanStack Query hooks. Mutations invalidate affected queries so tables and dashboard totals refresh after CRUD operations. The API URL comes from `VITE_API_URL`. Conflicts are rendered distinctly from ordinary validation errors and show the conflicting interval plus backend-selected alternatives.

## Database Design

- **Employee**: employee number, first/last name, fictional phone, JSON-encoded skills, active status, and timestamps.
- **Location**: name, fictional address/contact, required skills, and default daily start/end times.
- **Shift**: date, HH:mm start/end, status, notes, optional employee, and a required location. `employeeId` is nullable for unassigned shifts.
- **Availability**: one record per employee/date, an available flag, and an optional Finnish reason (e.g., "Sairasloma" for sickness).

SQLite stores timestamps and skill arrays in a portable demo-friendly format. Prisma handles relations and uniqueness constraints. The seed contains exactly eight named employees, five requested fictional locations, and at least twelve relative-date shifts, including confirmed, cancelled, and unassigned examples. Anna Virtanen has a shift from 08:00 to 12:00 today for immediate conflict testing.

## Sickness Management Feature

### Overview

When an employee calls in sick, supervisors can mark them unavailable and the system automatically:
1. Records the unavailability with an optional reason (e.g., "Flu", "Back pain")
2. Identifies all affected shifts for that employee on that date
3. Suggests suitable replacement candidates ranked by availability

### Quick Start (90 Seconds)

```bash
npm run dev
# Open: http://localhost:5173/sairauksien-hallinta
# Click "Demo-skenaariot" (Demo Scenarios)
# Select "Influenssa" (or any scenario)
# Click "Merkitse poissa" (Mark Sick)
# Confirm in dialog
# See results with replacements!
```

### How to Use

**Step 1: Access the Feature**
- Navigate to: `http://localhost:5173/sairauksien-hallinta`
- Or click **Sairauksien hallinta** in the left sidebar (scroll down)

**Step 2: Mark Employee Sick**
1. Select an employee from the dropdown
2. Choose the absence date with the date picker (defaults to today); future dates can be selected
3. (Optional) Add a reason (e.g., "Influenssa", "Sairasloma", "Back pain")
4. Click **Merkitse poissa** (Mark Sick)
5. Confirm in the dialog

**Step 3: Review Results**
- See a list of all affected shifts for that employee
- For each shift, view:
  - **🟢 Saatavilla (Available)**: Employees with no conflicts, required skills, available that day
  - **🟡 Päällekkäiset (Overlapping)**: Employees with schedule conflicts that day
  - **⚫ Ei saatavilla (Unavailable)**: Inactive employees, those lacking skills, or unavailable that day

**Step 4: Assign Replacements** (from Shift Planning)
- Go to Shift Planning (Vuorosuunnittelu)
- Use standard shift assignment to replace the sick employee
- The system suggests the available employees from the sickness feature

### Cancel Sickness

To mark an employee as available again:
1. Navigate to **Sairauksien hallinta**
2. Scroll to the **Peruuta poissaolo** (Cancel Sickness) section
3. Select the employee and date
4. Click **Peruuta poissaolo** (Cancel Sickness)
5. Confirm in the dialog
- Employee is now marked available again

### Demo Scenarios

Three pre-filled demo scenarios are available to quickly test the feature:

| Scenario | Employee | Shifts | Description |
|----------|----------|--------|-------------|
| 🤒 Influenssa | Mikko Laine | 1-2 | Common flu scenario |
| 🛏️ Sairasloma | Sara Niemi | 2-3 | General sick leave |
| 🦴 Niska-hartia-oireyhtymä | Jussi Korhonen | 3+ | Neck/shoulder syndrome |

Just click **Demo-skenaariot** (Demo Scenarios) and select one to auto-fill the form.

### Sample Employees

All these employees are available for testing:

- Anna Virtanen (EMP-001) - Skills: pesuaineet, lattiat
- Mikko Laine (EMP-002) - Skills: pesuaineet, lattiat
- Sara Niemi (EMP-003) - Skills: ikkunat, pesuaineet
- Jussi Korhonen (EMP-004) - Skills: pesuaineet, lattiat
- Emilia Salonen (EMP-005) - Skills: pesuaineet, lattiat
- Antti Heikkinen (EMP-006) - Skills: ikkunat, pesuaineet
- Laura Mäkelä (EMP-007) - Skills: pesuaineet, lattiat
- Oskari Lehto (EMP-008) - Skills: pesuaineet, lattiat

### Sample Locations

- Toimistotalo A (Helsinki) - Required: pesuaineet, lattiat
- Kauppakeskus B (Espoo) - Required: ikkunat, pesuaineet
- Hotelli C (Tampere) - Required: pesuaineet, lattiat
- Koulurakennus D (Turku) - Required: pesuaineet, lattiat
- Lääkärikeskus E (Helsinki) - Required: pesuaineet, lattiat

### API Endpoints

#### Mark Employee Sick

```
POST /api/sickness/mark-sick
Content-Type: application/json

{
  "employeeId": 2,
  "date": "2024-12-01",
  "reason": "Sairasloma"
}
```

**Response (200):**
```json
{
  "date": "2024-12-01",
  "employee": {
    "id": 2,
    "firstName": "Mikko",
    "lastName": "Laine",
    "skills": ["pesuaineet", "lattiat"]
  },
  "reason": "Sairasloma",
  "affectedShifts": [
    {
      "id": 15,
      "date": "2024-12-01",
      "startTime": "14:00",
      "endTime": "16:00",
      "location": {
        "id": 2,
        "name": "Kauppakeskus B"
      }
    }
  ],
  "replacements": [
    {
      "shift": { /* shift data */ },
      "available": [ /* qualified employees */ ],
      "overlapping": [ /* employees with conflicts */ ],
      "unavailable": [ /* unavailable employees */ ]
    }
  ]
}
```

#### Get Affected Shifts

```
GET /api/sickness/affected-shifts?employeeId=2&date=2024-12-01
```

**Response (200):** Array of shifts affected by the employee's unavailability.

#### Suggest Replacements

```
GET /api/sickness/replacements/15
```

**Response (200):**
```json
{
  "shift": { /* shift details */ },
  "available": [ /* can take shift */ ],
  "overlapping": [ /* have conflicts */ ],
  "unavailable": [ /* cannot take shift */ ]
}
```

**Error Responses:**

```json
// 404 Employee not found
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Työntekijää ei löytynyt."
  }
}

// 404 Sickness marking not found
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Ei olemassa olevaa sairauspoissaoloa tälle työntekijälle tällä päivämäärällä."
  }
}

// 422 Employee already available
{
  "error": {
    "code": "NOT_SICK",
    "message": "Työntekijä ei ole merkitty poissaolevaksi."
  }
}
```

## REST API

All application endpoints are under `/api`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Service health check |
| GET | `/api/employees` | List employees |
| GET | `/api/employees/:id` | Employee detail |
| POST | `/api/employees` | Create employee |
| PUT | `/api/employees/:id` | Update employee |
| DELETE | `/api/employees/:id` | Delete employee |
| GET | `/api/locations` | List locations |
| POST | `/api/locations` | Create location |
| PUT | `/api/locations/:id` | Update location |
| DELETE | `/api/locations/:id` | Delete location |
| GET | `/api/shifts` | List/filter shifts |
| GET | `/api/shifts/:id` | Shift detail |
| POST | `/api/shifts` | Create shift |
| PUT | `/api/shifts/:id` | Update shift |
| PATCH | `/api/shifts/:id/cancel` | Cancel shift |
| POST | `/api/shifts/:id/assign` | Assign employee to shift |
| GET | `/api/shifts/availability` | Availability and conflict state |
| **POST** | **`/api/sickness/mark-sick`** | **Mark employee sick, get affected shifts & replacements** |
| **GET** | **`/api/sickness/affected-shifts`** | **Get shifts affected by employee unavailability** |
| **GET** | **`/api/sickness/replacements/:shiftId`** | **Get replacement suggestions for a shift** |
| GET | `/api/availability` | Availability for a date with optional location/time |
| GET | `/api/availability/records` | List all availability records |
| PUT | `/api/availability` | Upsert availability record |
| POST | `/api/availability` | Upsert availability record |
| GET | `/api/dashboard/stats` | Dashboard statistics/upcoming shifts |

Shift filters include `date`, `from`, `to`, `employeeId`, `locationId`, and `status`. Availability accepts `date`, and optionally a `locationId`, `startTime`, `endTime`, or `shiftId`.

Typical errors use:

```json
{
  "error": {
    "code": "SCHEDULING_CONFLICT",
    "message": "Työntekijällä on jo toinen työvuoro kyseisenä aikana."
  }
}
```

Conflict errors additionally contain `conflictingShift` and `alternativeEmployees`.

## Local Setup

### Requirements

- Node.js 20 or newer
- npm 9 or newer

No external database server is required.

### Install and Initialize

```bash
npm install
npm run db:migrate
npm run db:seed
```

The default database URL is `file:./prisma/dev.db` from the backend workspace. Copy `.env.example` values into `backend/.env` and/or `frontend/.env.local` only when overriding defaults:

```bash
# backend/.env
DATABASE_URL="file:./prisma/dev.db"
PORT=3001
FRONTEND_ORIGIN="http://localhost:5173"

# frontend/.env.local
VITE_API_URL="http://localhost:3001/api"
```

### Development

```bash
npm run dev
```

- Frontend: <http://localhost:5173>
- API: <http://localhost:3001/api>
- Health: <http://localhost:3001/api/health>

The Vite development server proxies or directly calls the configured API URL.

### Test

```bash
npm test
```

Tests cover valid creation, overlapping rejection, non-overlaps, exact-boundary shifts, cancelled-shift exclusion, inactive and under-skilled employees, invalid hours, alternative suggestions, sickness marking, affected shifts, replacement suggestions, and frontend layout/conflict behavior.

### Production Build

```bash
npm run build
```

Generated output is written to `backend/dist` and `frontend/dist`. The API can then be started with:

```bash
npm start
```

For production, deploy the frontend `dist` to any static host and configure `VITE_API_URL` at build time.

### Docker Compose

Build and start the application with:

```bash
docker compose up --build
```

The web application is available at <http://localhost:5173> and the API health endpoint at <http://localhost:3001/api/health>. Compose runs Prisma migrations before starting the API and seeds the persistent SQLite volume only when its database does not exist yet.

Stop the containers without deleting data:

```bash
docker compose down
```

To also delete the persistent database and start with fresh demo data:

```bash
docker compose down --volumes
```

## Demo Scenarios

### Scenario A: Normal Scheduling

1. Open **Vuorosuunnittelu** (Shift Planning)
2. Create a new shift for today
3. Select **Anna Virtanen** as the employee
4. Choose **Toimistotalo A** (Office Building A) as the location
5. Set time: **12:00–14:00** (after her 08:00–12:00 shift)
6. ✅ Assignment succeeds

### Scenario B: Scheduling Conflict

1. Open **Vuorosuunnittelu**
2. Create a new shift for today
3. Select **Anna Virtanen**
4. Choose **Toimistotalo A**
5. Set time: **10:00–14:00** (overlaps 08:00–12:00)
6. ❌ Conflict rejected with error: "Työntekijällä on jo toinen työvuoro kyseisenä aikana."
7. The UI displays:
   - The conflicting 08:00–12:00 shift
   - Alternative employees (e.g., Mikko Laine, Sanna Kallio)
8. Select an alternative and retry → ✅ Success

### Scenario C: Unexpected Absence (Sickness)

1. Open **Sairauksien hallinta** (Sickness Management)
2. Click **Demo-skenaariot** (Demo Scenarios)
3. Select **Influenssa** (Flu)
4. Click **Merkitse poissa** (Mark Sick)
5. Confirm in the dialog
6. The system:
   - ❌ Rejects new assignments for that employee today
   - 🔍 Identifies affected shifts
   - ✅ Suggests replacement candidates (ranked by availability)
7. Go to **Vuorosuunnittelu** and reassign the shifts using the suggestions

## Testing the Workflows

### Conflict Detection

```bash
# After running the app:
curl -X POST http://localhost:3001/api/shifts/1/assign \
  -H "Content-Type: application/json" \
  -d '{"employeeId": 1}'
```

Expected response (409):
```json
{
  "error": {
    "code": "SCHEDULE_CONFLICT",
    "message": "Työntekijällä on jo toinen työvuoro kyseisenä aikana."
  },
  "conflictingShift": { ... },
  "alternativeEmployees": [ ... ]
}
```

### Sickness Workflow

```bash
curl -X POST http://localhost:3001/api/sickness/mark-sick \
  -H "Content-Type: application/json" \
  -d '{"employeeId": 2, "date": "2024-12-01", "reason": "Sairasloma"}'
```

Expected response (200):
```json
{
  "date": "2024-12-01",
  "employee": { ... },
  "reason": "Sairasloma",
  "affectedShifts": [ ... ],
  "replacements": [ ... ]
}
```

### Cancel Sickness

```bash
curl -X POST http://localhost:3001/api/sickness/cancel-sick \
  -H "Content-Type: application/json" \
  -d '{"employeeId": 2, "date": "2024-12-01"}'
```

Expected response (200):
```json
{
  "date": "2024-12-01",
  "employee": { ... },
  "message": "Poissaolo peruutettu onnistuneesti"
}
```

## Deployment

The application has no secrets or external business dependencies.

### Backend Host

1. Build the workspace: `npm run build`.
2. Provide `DATABASE_URL` with a writable SQLite path (or update Prisma for an external production database before large-scale use).
3. Run `npm run db:migrate` and `npm run db:seed` against the deployment database if demo records are desired.
4. Start with `npm start` and expose `PORT` (default 3001).
5. Monitor `/api/health`.
6. Persist the SQLite file on a durable volume; ephemeral hosting will otherwise lose data between releases.

### Frontend Host

1. Set `VITE_API_URL` to the deployed backend URL ending in `/api`.
2. Run `npm run build -w frontend`.
3. Publish `frontend/dist`.
4. Configure your reverse proxy/platform to preserve `/` client-side routes and allow the frontend origin to reach the API.

For a demo environment, placing the backend behind one HTTPS hostname and serving the frontend from a second static hostname is sufficient. No production credentials are included.

## Known Limitations

- Authentication and role-based access control are intentionally omitted.
- All seeded identities and contact information are fictional.
- SQLite is convenient for a single-instance demo but not ideal for horizontal scale or multi-writer deployments.
- Availability is modeled per date, not as recurring working-hour patterns.
- Notifications are in-app only; no SMS, email, or payroll integrations exist.
- The demo does not perform overnight shifts, timezone conversion, or DST-aware roster generation.
# SiivousVuoro
