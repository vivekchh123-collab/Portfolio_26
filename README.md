# Dynamic Developer Portfolio & Credential Showcase

A modern, full-stack personal portfolio built with **Next.js (App Router)**, **Clerk** authentication, **Supabase** and **Tailwind CSS**. It works on desktop and mobile, and every write to the database goes through checked server routes.

---

## Key Features

### Portfolio
- **Profile & hero editor:** in-browser modal for bio, role, name, signature and compressed image uploads.
- **Projects showcase:** live URLs, tech tags, multi-screenshot galleries, full-screen lightbox.
- **Certificates showcase:** credential links, multi-image previews, modal editing.
- **Public engagement:** visitors can like, follow and comment without signing in (rate limited and capped on the server).
- **Custom links:** GitHub, LeetCode, LinkedIn and others, with custom icons.
- **Shareable profile previews:** `?viewUser=[USER_ID]`.
- **Dark / light theme.**

### Resume
- Modern resume layout: summary, experience, education, skills, **projects, certifications, achievements** and an "Open to work" badge.
- Print-friendly (save as PDF from the browser).
- **Password protected on the server.** Visitors only receive name and role until they unlock it. Passwords are stored as scrypt hashes, never in plain text.
- Resume-access requests are emailed to the owner (recipient is looked up server-side, never taken from the browser).

### Experience extras
- **Mobile-first navigation:** full desktop navbar on large screens, a 3-line hamburger menu on phones.
- **Cinematic intro:** particle animation that spells the visitor's name (or the logged-in user's name). Plays once per visit, skippable with the Skip button or Esc, disabled for "reduce motion".
- **Command Center** (`Ctrl/Cmd + K`, or the floating button): page search, a mini terminal (`help`, `whoami`, `projects`, `certs`, `skills`, `open <page>`) and **voice commands** where the browser supports them.
- **Job Match Analyzer:** paste a job description and get a match score against the portfolio. Runs fully in the browser.
- **Constellation background**, scroll-progress bar and back-to-top button.
- SEO: metadata, Open Graph and Person JSON-LD.

---

## Tech Stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Auth | Clerk (`@clerk/nextjs`) |
| Database | Supabase (PostgreSQL, JSONB) |
| Styling | Tailwind CSS 4 |
| Animation / icons | framer-motion, lucide-react |
| Email | nodemailer (Gmail app password) |
| Language | TypeScript |

---

## Getting Started

### 1. Clone and install
```bash
git clone https://github.com/vivekchh123-collab/portfolio-app.git
cd portfolio-app
npm install
```

### 2. Environment variables
Copy `.env.example` to `.env.local` and fill it in. **Never commit `.env.local`.**

```bash
# Public (safe in the browser)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...

# SECRET (server only - never add NEXT_PUBLIC_ to these)
CLERK_SECRET_KEY=sk_test_...
SUPABASE_SERVICE_ROLE_KEY=...
GMAIL_USER=you@gmail.com
GMAIL_APP_PASSWORD=...
```

`SUPABASE_SERVICE_ROLE_KEY` is required. Without it the save, resume and engagement routes refuse to run (they fail closed).

### 3. Database
Run these in the Supabase **SQL Editor**, in this order.

**a) Create the table**
```sql
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE,
  name TEXT DEFAULT 'Portfolio Owner',
  email TEXT,
  role TEXT DEFAULT 'Software Engineer',
  bio TEXT DEFAULT 'Building scalable web experiences.',
  signature TEXT DEFAULT 'Signature',
  profile_img TEXT,
  follower_count INT DEFAULT 0,
  following_count INT DEFAULT 0,
  like_count INT DEFAULT 0,
  total_cgpa TEXT,
  semester_grades JSONB DEFAULT '[]'::jsonb,
  custom_links JSONB DEFAULT '[]'::jsonb,
  projects JSONB DEFAULT '[]'::jsonb,
  certificates JSONB DEFAULT '[]'::jsonb,
  project_likes_map JSONB DEFAULT '{}'::jsonb,
  project_comments_map JSONB DEFAULT '{}'::jsonb,
  cert_likes_map JSONB DEFAULT '{}'::jsonb,
  cert_comments_map JSONB DEFAULT '{}'::jsonb,
  resume_data JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);
```
If your table already exists, skip this and keep your current one. The next step adds what is missing.

**b) Lock it down:** run `supabase/security.sql` from this repo, **only after** `SUPABASE_SERVICE_ROLE_KEY` is set on the server (locally and on Vercel). It will:
- add the `resume_password_hash` column,
- turn on Row Level Security and remove the old open insert/update policies,
- allow the public browser key to **read only safe columns** (not `email`, `resume_data` or `resume_password_hash`),
- block all browser writes. Writes happen only through the API routes below.

> The old setup used open `INSERT/UPDATE` policies with `USING (true)`. That let anyone on the internet edit any profile. Do not use it.

### 4. Run
```bash
npm run dev
```
Open http://localhost:3000.

---

## Security Model

| Layer | What it does |
|---|---|
| **Auth** | `/api/profile` requires a valid Clerk session and can only write the caller's own row. |
| **Database** | RLS on. Browser (anon key) has read-only access to non-sensitive columns. The service-role key exists only on the server. |
| **Resume** | Password checked on the server, hashed with scrypt, brute-force limited (per IP and per profile). Old plain-text passwords are migrated to hashes on first successful unlock. |
| **Engagement** | `/api/engagement` validates every action, caps comment length and count, rate limits by IP, and only the profile owner can delete comments. |
| **Email** | `/api/send-access-request` looks up the recipient in the database, strips header injection, escapes HTML, and is rate limited. |
| **Input** | Strict allow-list validators in `lib/validators.ts`. Only `http/https` links, and `https` or safe `data:` images (no SVG). |
| **Headers** | CSP, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, COOP and HSTS in `next.config.ts`. No `X-Powered-By`, no public source maps. |
| **Same-origin** | State-changing routes reject cross-origin requests. |

**Known limits**
- Rate limiting is in memory per server instance. For heavy traffic, use a shared store such as Upstash Redis.
- Likes and follows from anonymous visitors cannot be made fully tamper-proof without visitor accounts.
- Vercel limits request bodies to about 4.5 MB, so saving many large images at once can fail. Compress images.
- Run `npm audit` regularly and keep `next`, `@clerk/nextjs` and `nodemailer` up to date.

---

## Project Structure

```
├── app/
│   ├── api/
│   │   ├── profile/route.ts             # authenticated profile saves
│   │   ├── resume/route.ts              # resume read + password unlock
│   │   ├── engagement/route.ts          # likes, follows, comments
│   │   └── send-access-request/route.ts # resume access email
│   ├── certificates/        # certificates page
│   ├── projects/            # projects page
│   ├── resume/              # resume page
│   ├── layout.tsx           # root layout, metadata, SEO
│   ├── not-found.tsx        # 404 page
│   └── page.tsx             # home / hero
├── components/
│   ├── editor/              # in-browser editor modals
│   ├── Loading/             # skeleton loaders
│   ├── CinematicIntro.tsx   # particle welcome screen
│   ├── CommandCenter.tsx    # Ctrl+K palette, terminal, voice, job match
│   ├── Constellation.tsx    # animated background
│   ├── Navbar.tsx           # desktop nav + mobile hamburger
│   ├── ProfileProvider.tsx  # profile context, mounts shared widgets
│   └── ScrollEffects.tsx    # progress bar, back-to-top
├── lib/
│   ├── apiClient.ts         # browser helpers that call the API routes
│   ├── password.ts          # scrypt hashing
│   ├── security.ts          # rate limit, sanitisers, same-origin check
│   ├── skillMatch.ts        # job match logic
│   ├── supabaseAdmin.ts     # server-only service-role client
│   ├── supabaseClient.ts    # browser read-only client
│   └── validators.ts        # input allow-lists
├── supabase/security.sql    # RLS + column grants
├── proxy.ts                 # Clerk middleware
├── next.config.ts           # security headers / CSP
└── .env.example
```

---

## Customising

- **Intro screen for logged-out visitors:** edit `OWNER_NAME` and `OWNER_ROLE` at the top of `components/CinematicIntro.tsx`. Logged-in users automatically see their own name and role.
- **Job Match keywords:** edit the vocabulary list in `lib/skillMatch.ts`.

---

## Deployment (Vercel)

1. Push the repository to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new).
3. Add **all** variables from `.env.example` in Project Settings -> Environment Variables. Mark the secret ones for **Production** and do not expose them to the browser.
4. Deploy, open the site, and check the browser console for CSP errors.
5. Then run `supabase/security.sql` (see step 3b above).

### Moving Clerk to production
1. A Clerk production instance needs a **domain you own**. `*.vercel.app` is not accepted.
2. In Clerk, create the Production instance and add the DNS records it shows (CNAME). If you use Cloudflare, set them to **DNS only**.
3. Create your own Google OAuth credentials (Google Cloud Console) and paste the Client ID and Secret into Clerk's Google connection. Publish the consent screen, or add test users.
4. Replace the Clerk keys on Vercel with the `pk_live_` and `sk_live_` keys, then redeploy.
5. Development users do not carry over. After you sign up on the live site, update your row:
   ```sql
   update public.profiles set user_id = 'NEW_CLERK_ID' where user_id = 'OLD_CLERK_ID';
   ```
6. `next.config.ts` builds the Clerk host for the CSP from your publishable key, so no manual edit is normally needed.

---

## License

Personal portfolio project. Add a license of your choice before accepting contributions.
