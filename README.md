# TutorMate AI

Home-tuition management for one private tutor (about 30–50 students, 1st–12th standard).
React + Vite + Tailwind + framer-motion on the front, Node/Express + Prisma + PostgreSQL on the back.
There are two kinds of account (teacher and student). Parents have no login; a student's guardian name and phone are plain contact details. No payments or fees.

## Setup

Requirements: Node 18+, PostgreSQL 14+.

```bash
createdb tutormate

# backend
cd backend
cp .env.example .env          # set DATABASE_URL and a long random JWT_SECRET
npm install
npx prisma migrate dev --name init     # if you migrated the old Phase 1 schema: npx prisma migrate reset
npm run prisma:seed
npm run dev                   # http://localhost:5000

# frontend (new terminal)
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

Production build: `cd frontend && npm run build`.

## Demo accounts (created by the seed)

| Account | Username or email | Password |
|---|---|---|
| Teacher | `teacher` / teacher@tutormate.test | `Teacher@123` |
| Students | `arun`, `meena`, `karthik` (8th), `divya`, `surya` (10th) — or `<name>@tutormate.test` | `Student@123` |

These are demo passwords. Change them (Settings → Password) before using the app with real students.
Everyone signs in at `/login`; the server decides from the account where to send them.

## Checks

```bash
cd backend
npm test        # unit tests for grading, ranking, conflicts, attendance %, dates
npm run smoke   # end-to-end API flow against a running server (needs migrate + seed + npm run dev)
```

The smoke test covers: login, student creation, scheduling and conflict detection, attendance, homework assign/submit/review, tests and marks, and that a student gets 403/404 on teacher endpoints and other students' data.

## How it is organised

- `backend/src/routes/*` — route modules (handlers live in the route files, with zod schemas beside them).
- `backend/src/utils/logic.js` — grading, ranking, overlap, attendance %, date helpers (unit tested).
- `backend/src/utils/scope.js`, `studentReport.js` — which classes a student sees; one report builder shared by teacher and student views.
- `/api/me/*` is the student-only API. The student is taken from the login token; no endpoint accepts a student id from the client.
- `frontend/src/components/ui/` — design-system components; `components/anim/` — animations (confetti is lazy-loaded; all motion respects reduced-motion settings).

## Notes

- Dates: class and test dates are calendar dates; homework is due at the end of that day in IST.
- Uploaded files (5 MB; pdf, images, doc, docx, txt) are stored in `backend/uploads` under random names and served from `/uploads`. Anyone with the link can open a file, so do not upload anything sensitive.
- Class conflicts: two non-cancelled classes on the same date cannot overlap (there is one teacher).
- Public contact form messages are saved and shown in Settings → Enquiries.
- Forgot-password by email is not included; the teacher resets a student's password from the student page.
