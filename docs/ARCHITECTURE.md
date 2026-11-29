# Architecture — Personal Growth OS

## 1. Architectural Overview

Personal Growth OS is built as a single-user, mobile-first Next.js App Router application backed by Supabase PostgreSQL and Supabase Auth. There is no separate Express backend or third-party ORM at this stage; Next.js Server Components, Server Actions, and Route Handlers handle all application backend logic.

```text
Browser / Mobile Web
  │
  ├── src/proxy.ts (Next.js 16 session refresh + route guard)
  │
  ├── App Router Pages (Server Components by default)
  │     ├── (auth)/       Public auth routes (/login, /signup, /forgot-password, /reset-password)
  │     ├── auth/callback Email confirmation & PKCE code exchange
  │     └── (workspace)/  Protected modules (/home, /end-note, /learning, /inbox, /milestones, /analytics, /reports, /settings)
  │
  ├── Interactive UI (Client Components where required)
  │     └── React Hook Form + Zod + shadcn/ui + Sonner + next-themes
  │
  ├── Service & Validation Layer (src/lib/)
  │     ├── validations/  Zod schemas shared across client & server
  │     ├── actions/      Server Actions (auth, future CRUD mutations)
  │     ├── services/     Data access modules (server-side)
  │     └── supabase/     Browser client, Server client, Proxy session helper
  │
  └── Supabase (PostgreSQL + Auth + RLS)
```

## 2. Rendering & State Boundaries

- **Server Components by default:** Layouts and pages under `src/app/(workspace)/` verify authentication on the server via `requireAuthenticatedUser()` and fetch user data via `src/lib/services/`.
- **Client Components only when needed:** Interactive forms (`src/components/auth/*`), navigation active states (`desktop-sidebar.tsx`, `mobile-bottom-nav.tsx`), theme switcher (`theme-toggle.tsx`), and tab state (`end-note-shell.tsx`).
- **No localStorage database:** Browser `localStorage` is never used as permanent application storage. Only `next-themes` uses client storage for UI theme preference.

## 3. Authentication & Session Architecture

1. **Cookie-based SSR auth (`@supabase/ssr`):**
   - `src/lib/supabase/client.ts`: `createBrowserClient` for Client Components.
   - `src/lib/supabase/server.ts`: `createServerClient` with `await cookies()` for Server Components, Server Actions, and Route Handlers.
   - `src/lib/supabase/proxy.ts` + `src/proxy.ts`: Uses the Next.js 16 `proxy.ts` convention to refresh expired sessions on every request and redirect unauthenticated users away from protected workspace routes.
2. **Defense-in-depth verification:**
   - `src/proxy.ts` handles request-level redirects.
   - `(workspace)/layout.tsx` and protected Server Components also call `requireAuthenticatedUser()` (`supabase.auth.getUser()`) so auth is always verified against Supabase Auth on the server.
3. **Environment separation:**
   - Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are used in application code.
   - No `SUPABASE_SERVICE_ROLE_KEY` is exposed to the browser or required in this foundation.

## 4. Security & Privacy Standards

- **Row Level Security (RLS):** Every user-owned table in `public` must have `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` and explicit ownership policies (`auth.uid() = user_id` or `auth.uid() = id`) before any data access is exposed.
- **Private diary & attachments:** Daily reflections, notes, and future image attachments must never be publicly readable by default.
- **Input validation:** All forms and Server Actions validate inputs with Zod before calling Supabase.

## 5. Free-Tier Compatibility

The foundation is designed to run within:
- **Supabase Free** (PostgreSQL, Auth, RLS, Storage)
- **Vercel Hobby** (personal, non-commercial Next.js hosting)

No paid external services (Redis, paid transactional email providers, third-party analytics, or AI APIs) are included in this stage.

Capabilities that may require a paid plan or external service in the future:
- **Custom SMTP / high-volume email:** Supabase's built-in hosted email service has strict rate limits and recipient restrictions; normal production email verification and password reset delivery typically require configuring custom SMTP.
- **Large attachment storage or database growth:** Exceeding free-tier database size, egress, or storage quotas.
- **Optional V2 AI features:** Deferred until after the core V1 system is complete.

No guarantee is made that third-party providers will keep their free tiers unchanged indefinitely.
