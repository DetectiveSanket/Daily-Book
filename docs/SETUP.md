# Setup Guide — Personal Growth OS

## 1. Prerequisites

- Node.js 20+ (tested on Node 26.6.0)
- npm 10+
- A Supabase account (Free tier is sufficient)

## 2. Local Environment Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   (On Windows PowerShell: `Copy-Item .env.example .env.local`)

## 3. Create a Supabase Project

1. Go to [Supabase Dashboard](https://supabase.com/dashboard) and create a new project.
2. Once provisioned, open **Project Settings → API** (or **Data API / API Keys**).
3. Copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **Publishable key** (or `anon` public key) → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
4. Paste them into `.env.local`. Never commit `.env.local` or add a `service_role` key to client-exposed variables.

## 4. Configure Supabase Auth Redirect URLs

In your Supabase Dashboard, go to **Authentication → URL Configuration**:

1. **Site URL:**
   - Local development: `http://localhost:3000`
   - Production (Vercel): `https://<your-vercel-domain>`
2. **Redirect URLs** (add all that apply):
   - `http://localhost:3000/auth/callback`
   - `https://<your-vercel-domain>/auth/callback`

These allow email confirmation links and password reset links to return to `/auth/callback` and exchange the token/code for a cookie session.

> **Important Note on Email Delivery:**
> Supabase's default hosted email service has strict rate limits and delivery restrictions (it is intended primarily for development/testing). For reliable email verification and password-reset delivery in normal use, configure a **Custom SMTP** provider under **Authentication → SMTP Settings** in your Supabase Dashboard.

## 5. Run the Initial Database Migration

Apply `supabase/migrations/20261129000001_create_profiles.sql` to create `public.profiles`, RLS policies, and the `on_auth_user_created` trigger.

### Option A: Supabase CLI
```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

### Option B: Supabase SQL Editor
1. Open **SQL Editor** in your Supabase Dashboard.
2. Paste the contents of `supabase/migrations/20261129000001_create_profiles.sql` and run it.

### Generate Database Types (Optional after migration)
Once the schema is applied to your project, generate `src/types/database.types.ts`:
```bash
npx supabase gen types typescript --project-id <your-project-ref> > src/types/database.types.ts
```

## 6. Run Locally

```bash
npm run dev
```

Open `http://localhost:3000`. Unauthenticated visitors are redirected to `/login`.
