# Personal Growth OS

A mobile-first personal productivity, daily journaling, learning, and self-improvement application built with Next.js App Router, Tailwind CSS, shadcn/ui, and Supabase.

> **Current Stage:** Foundation & Architecture Initialization (Auth, Supabase SSR, `profiles` migration with RLS, responsive App Shell, and module placeholders).

---

## 1. What Personal Growth OS Is

Personal Growth OS brings daily planning, end-of-day reflection, task follow-through, learning capture, personal milestones, analytics, and reports into one connected workspace:

**Plan → Execute → Learn → Reflect → Analyze → Improve**

Its core **END Note** workflow preserves a clear distinction between **Today's Plan** (intentional daily scheduling), **End of Day** (diary reflection and actual outcomes), and **All End Notes** (historical archive).

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS v4 |
| UI Components | shadcn/ui |
| Icons | Lucide React |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Database SDK | `@supabase/supabase-js` |
| SSR Authentication | `@supabase/ssr` |
| Validation | Zod |
| Forms | React Hook Form (`@hookform/resolvers`) |
| Date Handling | `date-fns` |
| Notifications | Sonner |
| Theme Management | `next-themes` (Light, Dark, System) |
| Hosting | Vercel (Hobby / Free-tier compatible) |

---

## 3. Folder Structure

```text
personal-growth-os/
├── public/
├── src/
│   ├── app/
│   │   ├── (auth)/              # login, signup, forgot-password, reset-password
│   │   ├── (workspace)/         # Protected workspace routes
│   │   │   ├── layout.tsx       # Server-verified workspace shell
│   │   │   ├── home/
│   │   │   ├── end-note/
│   │   │   ├── learning/
│   │   │   ├── inbox/
│   │   │   ├── milestones/
│   │   │   ├── analytics/
│   │   │   ├── reports/
│   │   │   └── settings/
│   │   ├── auth/callback/       # Email confirmation & PKCE callback route
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── auth/                # Login, Signup, Forgot/Reset Password forms
│   │   ├── dashboard/           # Home Dashboard shell
│   │   ├── end-note/            # END Note 3-section shell
│   │   ├── layout/              # WorkspaceHeader & WorkspaceShell
│   │   ├── navigation/          # DesktopSidebar, MobileBottomNav, UserMenu
│   │   ├── shared/              # Providers, ThemeToggle, ModulePlaceholder
│   │   └── ui/                  # shadcn/ui primitives
│   ├── config/                  # Navigation config
│   ├── lib/
│   │   ├── actions/             # Server Actions
│   │   ├── constants/           # Built-in slogans
│   │   ├── services/            # Server-side auth & profile services
│   │   ├── supabase/            # client.ts, server.ts, proxy.ts
│   │   ├── validations/         # Zod schemas
│   │   ├── env.ts               # Environment validation
│   │   └── utils.ts
│   ├── types/                   # database.types.ts & profile.ts
│   └── proxy.ts                 # Next.js 16 session-refresh proxy
├── supabase/
│   ├── migrations/              # SQL migrations (initial profiles + RLS)
│   └── config.toml
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE_PLAN.md
│   └── SETUP.md
├── .env.example
└── package.json
```

---

## 4. Install & Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

# 3. Start the development server
npm run dev
```

Other scripts:
- `npm run build` — production build
- `npm run start` — run production build locally
- `npm run lint` — run ESLint
- `npx tsc --noEmit` — run TypeScript type checks

---

## 5. Supabase Setup & Migrations

See [docs/SETUP.md](docs/SETUP.md) for full instructions on:
- Creating a Supabase project and obtaining `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- Configuring Auth **Site URL** and **Redirect URLs** (`/auth/callback`)
- Custom SMTP notes for reliable email confirmation and password resets
- Applying `supabase/migrations/20261129000001_create_profiles.sql`
- Generating `src/types/database.types.ts` via the Supabase CLI

---

## 6. How Authentication Works

- Uses `@supabase/ssr` with cookie-based sessions across Browser, Server Components, Server Actions, and Route Handlers.
- `src/proxy.ts` (Next.js 16 proxy convention) refreshes sessions on each request and redirects unauthenticated users away from protected routes (`/home`, `/end-note`, `/learning`, `/inbox`, `/milestones`, `/analytics`, `/reports`, `/settings`).
- `(workspace)/layout.tsx` also verifies the user on the server via `requireAuthenticatedUser()`.
- Supports Sign Up, Login, Logout, Forgot Password, Password Reset (`/reset-password`), and Email Confirmation (`/auth/callback`).

---

## 7. Deploying to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the repository into [Vercel](https://vercel.com).
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in Vercel **Project Settings → Environment Variables**.
4. Deploy.
5. Add your Vercel production URL (`https://<your-app>.vercel.app/auth/callback`) to Supabase **Authentication → URL Configuration → Redirect URLs**.

---

## 8. Documentation & Next Stages

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System architecture, security model, and free-tier boundaries.
- [docs/DATABASE_PLAN.md](docs/DATABASE_PLAN.md) — Planned entities (`DailyNote`, `Task`, `DailyActivity`, `TaskHistory`, `LearningItem`, etc.) and business rules.
- [docs/SETUP.md](docs/SETUP.md) — Detailed environment, auth, and migration setup.

**Known limitations at this stage:**
- Module pages (`/end-note`, `/learning`, `/inbox`, `/milestones`, `/analytics`, `/reports`, `/settings`) are foundational UI shells; their database tables and CRUD logic will be implemented incrementally in Phases 1–5.
- `src/types/database.types.ts` is a pre-CLI stub until you link your Supabase project and run `supabase gen types`.
