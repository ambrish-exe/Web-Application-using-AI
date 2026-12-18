# Lost & Found Matcher

A centralized, privacy-first campus web platform where students report lost and found items and an automatic weighted matching engine detects, scores, and explains potential matches.

---

## Problem Statement

On college campuses, lost items are scattered across departmental offices, social media chats, and physical bulletin boards. Students who lose an item rarely know whether someone has already found it, and finders lack a structured way to verify ownership without exposing personal contact details.

## Proposed Solution

**Lost & Found Matcher** centralizes campus lost and found reporting into a single web application powered by Next.js, TypeScript, Tailwind CSS, and Supabase (PostgreSQL, Authentication, and Storage). Whenever a new lost or found report is created or updated, the server-side matching engine automatically compares it against active opposite-type reports, stores explainable similarity scores, and notifies both users.

---

## Features

- **Landing Page & Live Statistics**: Hero search, direct Report Lost / Report Found actions, How It Works overview, recently reported items, and live PostgreSQL counts.
- **Authentication & User Profiles**: Sign up, sign in, sign out, password reset flow, profile management, avatar upload, and personal report/claim history.
- **Lost & Found Reporting**: Separate, consistent forms for lost and found items with category selection, campus location suggestions, date validation, distinctive attributes (`color`, `brand`, `model`), and image uploads to Supabase Storage (JPEG, PNG, WebP up to 5 MB).
- **Browse & Search Directory**: Full-text keyword filtering, Lost/Found toggle, category, location, date range filters, newest/oldest sorting, and Grid/List views with dedicated item detail pages.
- **Automatic Weighted Matching Engine**:
  - Compares Lost reports exclusively against active/matched Found reports.
  - Calculates a 0–100 similarity score with High (`>= 75`), Medium (`>= 52`), and Low (`>= 35`) confidence indicators.
  - Displays score breakdowns, common keywords, and human-readable matching reasons.
  - Excludes claimed, closed, or flagged reports and prevents duplicate match pairs.
- **Claim & Recovery Workflow**: Claimants submit private identifying proof; finders or admins review claims (`pending`, `approved`, `rejected`) and approve recovery without exposing private email addresses publicly.
- **In-App Notifications**: Database-backed notifications for newly detected matches, incoming claims, claim decisions, and report status updates.
- **Admin Operations Console**: Role-restricted (`admin` / `moderator`) dashboard to manage reports, review pending claims, moderate flagged content, manage user roles/status, and trigger full campus match re-scans.
- **Light & Dark Mode**: Responsive SaaS-style interface across desktop, tablet, and mobile viewports.

---

## Technology Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Validation**: Zod v4
- **Backend & Database**: Next.js Route Handlers + Server Components, Supabase PostgreSQL with Row Level Security (RLS)
- **Authentication & Storage**: Supabase Auth (`@supabase/ssr`), Supabase Storage (`item-images` and `avatars` buckets)
- **Testing**: Vitest
- **Deployment**: Vercel

---

## Project Architecture

```text
src/
├── app/
│   ├── api/                 # Protected REST API routes (reports, matches, claims, flags, upload, admin, notifications)
│   ├── admin/               # Role-gated Admin Operations Console
│   ├── auth/callback/       # Supabase OAuth / email verification callback handler
│   ├── browse/              # Search & filter directory (grid/list views)
│   ├── dashboard/           # Personalized campus activity dashboard
│   ├── items/[type]/[id]/   # Dedicated Lost / Found detail & claim workflow page
│   ├── login/, signup/, forgot-password/, reset-password/
│   ├── matches/             # Automatic potential matches view
│   ├── profile/             # User profile, avatar, reports & claims management
│   └── report/lost/, report/found/
├── components/
│   ├── admin/               # Admin console tables & moderation actions
│   ├── items/               # ItemCard, ReportForm, BrowseExplorer, ItemDetailActions
│   ├── layout/              # Navbar, Footer, NotificationBell, ThemeToggle, ConfigBanner
│   ├── matches/             # MatchCard, MatchesView, ClaimModal
│   ├── profile/             # ProfileClient
│   └── ui/                  # Reusable Button, Input, Select, Textarea, Card, Badge, Modal, Toast, EmptyState
├── hooks/                   # Client hooks (useTheme)
├── lib/
│   ├── auth/                # Server session & role helpers
│   ├── data/                # Server queries & unified mappers
│   ├── matching/            # WeightedTextMatcher engine & matching persistence service
│   ├── notifications/       # Notification creation helper
│   ├── supabase/            # Browser, server, service-role, and storage helpers
│   └── validations/         # Zod schemas & image validation
├── types/                   # TypeScript interfaces aligned with PostgreSQL schema
└── proxy.ts                 # Next.js 16 session refresh & protected route guard
supabase/
├── migrations/0001_initial_schema.sql
└── seed.sql
```

---

## How the Matching Algorithm Works

The matching engine (`src/lib/matching/engine.ts`) implements a modular `MatcherProvider` interface (`WeightedTextMatcher`) using genuine text and attribute comparison (no random numbers or unimplemented AI claims):

1. **Tokenization & Normalization**: Lowercases text, removes punctuation and common stopwords, singularizes simple plurals (`bottles` -> `bottle`), and maps common campus synonyms (`hydroflask`/`thermos` -> `bottle`, `lib` -> `library`).
2. **Item Name Similarity (30% default weight)**: Blends Jaccard token overlap (45%) with Levenshtein-based fuzzy token alignment (55%) to tolerate minor typos.
3. **Description & Details Similarity (25% default weight)**: Applies the same blended similarity across description, identifying details, color, brand, and model.
4. **Category Match (15% default weight)**: Exact category match scores 100%, `Other` fallback scores 35%, mismatch scores 0%.
5. **Location Similarity (15% default weight)**: Evaluates exact/substring match and normalized campus location token overlap.
6. **Date Proximity (15% default weight)**: Rewards reports where the item was found on or shortly after the date lost (0 days = 100%, 1 day = 94%, up to 30+ days = 10%, and 0% if found more than 2 days before the reported loss).
7. **Distinctive Attributes Adjustment**: Rewards matching colors (+6), brands (+7), and models (+8), and applies a conflict penalty (-8) when both reports explicitly specify different colors.

All weights and the minimum threshold (`MATCH_MIN_SCORE_THRESHOLD`, default `35`) are configurable via environment variables.

---

## Environment Variables

Copy `.env.example` to `.env.local` and supply your Supabase credentials:

```bash
cp .env.example .env.local
```

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Your Supabase anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Recommended | Server-only key used for cross-user match persistence, notifications, and admin actions |
| `NEXT_PUBLIC_APP_URL` | Yes | Application base URL (e.g. `http://localhost:3000`) |
| `MATCH_WEIGHT_NAME` | No | Default `0.30` |
| `MATCH_WEIGHT_DESCRIPTION` | No | Default `0.25` |
| `MATCH_WEIGHT_CATEGORY` | No | Default `0.15` |
| `MATCH_WEIGHT_LOCATION` | No | Default `0.15` |
| `MATCH_WEIGHT_DATE` | No | Default `0.15` |
| `MATCH_MIN_SCORE_THRESHOLD` | No | Default `35` |

> **Security Note:** Never expose `SUPABASE_SERVICE_ROLE_KEY` in client components or commit `.env.local` to version control.

---

## Database Setup

1. Create a new project in [Supabase](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard.
3. Run the full migration script in `supabase/migrations/0001_initial_schema.sql`. This creates:
   - Tables: `profiles`, `lost_reports`, `found_reports`, `potential_matches`, `claim_requests`, `notifications`, `content_flags`
   - Public safe view: `public_profiles` (exposes only `id`, `full_name`, `avatar_url` without leaking emails or campus IDs)
   - Indexes, `updated_at` triggers, and automatic `handle_new_user` profile provisioning
   - Row Level Security (RLS) policies on all tables
   - Storage buckets (`item-images` and `avatars`) with per-user upload/delete policies
4. (Optional) See `supabase/seed.sql` for sample queries and promoting an initial admin account (`update public.profiles set role = 'admin' where email = '...';`).

---

## Installation & Running Locally

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

# 3. Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Running Tests, Lint, and Production Build

```bash
npm test      # Runs Vitest unit & service tests
npm run lint  # Runs ESLint
npm run build # Runs production Next.js build
npm start     # Serves the production build locally
```

---

## Deployment on Vercel

1. Push your repository to GitHub/GitLab/Bitbucket.
2. Import the project in [Vercel](https://vercel.com).
3. Add all environment variables from `.env.example` in Vercel Project Settings -> Environment Variables (setting `NEXT_PUBLIC_APP_URL` to your production domain).
4. Add your production URL + `/auth/callback` to **Supabase Authentication -> URL Configuration -> Redirect URLs**.
5. Deploy!
