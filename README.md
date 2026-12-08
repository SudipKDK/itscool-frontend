# School Management — Web

Next.js 16 (App Router) + React 19 + Tailwind 4. Talks to the API in `../backend`.

```bash
npm ci
API_URL=http://localhost:5005 npm run dev   # http://localhost:3000 (API_URL defaults to that)
```

With the backend running, `npm run seed:demo` (in `../backend`) creates a demo school:
`demo.admin@school.test` / `demo.teacher@school.test`, password `DemoPass2026!`.

## How it fits together

- **Same-origin API**: `next.config.ts` rewrites `/api/v1/*` to the backend, so the browser never
  makes cross-origin calls and the refresh cookie (httpOnly, SameSite=Strict, path `/api/v1/auth`)
  stays first-party. The rewrite adds no `X-Forwarded-For` and forwards a client-sent one unchanged,
  so never expose this server directly: put a load balancer or reverse proxy in front that appends the
  client IP to `X-Forwarded-For`, and set the backend's `TRUST_PROXY=1` (see the backend README).
- **Auth** (`lib/auth.tsx`, `lib/api.ts`): the access token lives only in memory. On load and on any
  401 the client refreshes once via the cookie (single-flight; one delayed retry covers several tabs
  rotating at once) and retries the request. Sign-out revokes the refresh token server-side.
- **Tenancy**: the selected school is sent as `x-school-id`; the navigation and actions are shown
  according to the user's permissions in that school (`can("student.create")`), while the API
  remains the actual authority.
- **Data loading**: `useResource` (keyed by school + inputs, ignores stale responses, never shows
  another school's data); `useSubmit` for forms (no double submits, shows the API's error message).

## Screens

| Route | Who | What |
| --- | --- | --- |
| `/login`, `/register` | everyone | sign in / create account |
| `/dashboard` | members | school overview; first-time users create their school here |
| `/setup` | admins | academic years, grades, subjects, rooms, daily periods |
| `/sections`, `/sections/[id]` | admins, teachers | sections per year; subjects + teachers, roster/enrollment, weekly timetable with conflict checks |
| `/students`, `/students/[id]` | admins, teachers | search/paginate, admission (student + enrollment + guardian), status, history, guardians |
| `/teachers` | admins | onboard by email, deactivate/reactivate |
| `/members` | admins | add/remove roles |
| `/my-classes` | teachers | today's classes, my sections, week timetable |
| `/attendance` | admins, teachers | daily register (P/A/L/E/½), submit locks, corrections with reason |
| `/notifications` | everyone | inbox with unread badge; guardians choose email / in-app |
| `/announcements` | everyone | addressed to you, unread badge; admins publish to school/grade/section |
