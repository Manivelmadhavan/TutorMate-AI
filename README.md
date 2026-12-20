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

## Deploy for free

This layout uses Cloudflare Pages for the static frontend, Render's free Node service for the API, Neon for PostgreSQL, and Cloudinary for durable uploads. No billing card is required when each provider permits signup without one; their signup requirements can change. Do not use a public GitHub repository for real `.env` files.

### 1. Push the project to GitHub

1. Sign in to [GitHub](https://github.com), choose **New repository**, enter `tutormate-ai`, choose **Private** if desired, and create it without adding a README (this folder already has one).
2. From this project folder run:

   ```bash
   git init
   git add .
   git status --short
   git commit -m "Prepare TutorMate AI deployment"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/tutormate-ai.git
   git push -u origin main
   ```

3. Before committing, check `git status` for `.env`, `backend/uploads`, `backend/private-chat-files`, and `backend/backups`. `.env` is ignored. Never paste secrets into commits or issue reports.

### 2. Create the Neon database

1. Sign in to [Neon](https://neon.tech) and create a project. Choose the nearest region available (Singapore is a reasonable choice from India).
2. Open **Connection Details**. Copy the pooled URL into `DATABASE_URL`, and the direct URL into `DIRECT_URL`. Keep both private. The schema uses the pooled URL at runtime and the direct URL for migrations.
3. Check the Neon dashboard’s **Usage** page for compute hours and storage.

### 3. Create Cloudinary storage

1. Create/sign in to a [Cloudinary](https://cloudinary.com) account.
2. From the Console dashboard, copy the cloud name and API key, and reveal/copy the API secret.
3. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Production uploads use Cloudinary; development can keep local disk with `UPLOAD_STORAGE=local`. Chat uploads use authenticated Cloudinary assets and the API checks membership before issuing a signed delivery URL.

### 4. Deploy the API on Render

1. Sign in to [Render](https://render.com), choose **New + → Blueprint**, connect the GitHub repo, and select it. Render reads `render.yaml` from the repository root.
2. In the service’s **Environment** page set `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `CLIENT_URL`, the three `CLOUDINARY_*` values, and `TEACHER_EMAIL`, `TEACHER_PASSWORD`, `TEACHER_NAME`. Set `CLIENT_URL` to the final Pages URL after step 5 (a comma-separated list is supported). Leave `UPLOAD_STORAGE=cloudinary` and `NODE_ENV=production` as configured.
3. Generate a JWT secret on your computer with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

   Put the result in Render’s `JWT_SECRET` field only. Never commit it.
4. Wait for deploy. The build runs `prisma migrate deploy`; then open **Shell** if available and run `npm run seed:prod` once. Render free instances may not provide an interactive shell; if yours does not, run this from your computer with `DATABASE_URL` and `DIRECT_URL` temporarily set to the Neon URLs and `TEACHER_*` set in that shell, from `backend`: `npm ci && npm run seed:prod`. Clear those temporary shell variables afterward.
5. Visit `https://YOUR-SERVICE.onrender.com/api/health`. It should return `{"status":"ok"}`. `/api/health` does not query Neon. Use `/api/health/db` only for a manual database check.

### 5. Deploy the frontend on Cloudflare Pages

1. In [Cloudflare](https://dash.cloudflare.com), choose **Workers & Pages → Create → Pages → Connect to Git** and select the repository.
2. Set the root directory to `frontend`, build command to `npm run build`, and output directory to `dist`.
3. Add `VITE_API_URL=https://YOUR-SERVICE.onrender.com/api` under Pages **Settings → Environment variables** for production, then deploy.
4. Copy the `*.pages.dev` URL. Add it to Render’s `CLIENT_URL` (comma-separate additional trusted origins, with no trailing slash), then redeploy the API. CORS and Socket.IO use the same allow-list.
5. Confirm refreshing `/student/marks` and `/teacher/students` works. `frontend/public/_redirects` handles SPA routes.

### 6. Keep the API warm (optional)

In [UptimeRobot](https://uptimerobot.com), choose **Add New Monitor → HTTP(s)**, name it TutorMate API, enter `https://YOUR-SERVICE.onrender.com/api/health`, and choose a 5-minute interval if the free plan offers it. This keeps the Render service warm. The health URL intentionally does not touch Neon.

### 7. Verify from phone and laptop

Open the Pages URL on both devices. Sign in with the production teacher account, create a student, upload an attachment, sign in as that student, open a deep link and refresh it, then sign out. Check the browser console for failed requests, CORS errors, or mixed-content errors. Use a small test file; production uploads live in Cloudinary, not Render’s ephemeral disk.

### 8. Custom domain (optional)

The default `*.pages.dev` and `*.onrender.com` addresses are enough and cost nothing. A custom domain is optional and normally costs money; it is not required for deployment.

### Free-tier limits and backups

- Render Free web services sleep after 15 minutes without inbound HTTP or WebSocket traffic and take about a minute to wake. The workspace receives 750 free instance hours per month; check Render **Usage**. Render says Free instances are for prototypes and hobby projects, and their filesystem is ephemeral. The optional monitor reduces cold starts but consumes service hours.
- Neon Free currently includes 100 CU-hours and 1 GB Postgres storage per project, 5 GB public network transfer, and scales to zero after 5 minutes. Check Neon **Usage**. Keep files in Cloudinary and avoid large base64 values in PostgreSQL.
- Cloudinary Free currently provides 25 monthly credits shared across transformations, storage, and bandwidth. Check Cloudinary Console usage, and keep uploads small.
- Cloudflare Pages Free currently allows 500 builds a month and one concurrent build. Check Pages **Builds** if pushes stop deploying.
- Render may suspend services when bandwidth or outbound traffic is unusually high. Keep images compact and avoid proxying large downloads through the API.
- Free plans do not guarantee automatic backups. Install PostgreSQL client tools (`pg_dump`) and run `cd backend && npm run backup` monthly with `DIRECT_URL` set. Copy the created `backend/backups/*.dump` file somewhere outside this machine; the local backup folder is ignored by Git.
- Check usage in the Render, Neon, and Cloudinary dashboards. Free plans can change. If a provider removes its free tier, move the API to another Node host and PostgreSQL to another PostgreSQL provider; this app only depends on Node, PostgreSQL, and S3-style/Cloudinary-compatible persistent file hosting.

### Deployment environment variable names

Backend: `PORT`, `NODE_ENV`, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`, `UPLOAD_STORAGE`, `UPLOAD_DIR`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `TEACHER_EMAIL`, `TEACHER_PASSWORD`, `TEACHER_NAME`.

Frontend: `VITE_API_URL`.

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
