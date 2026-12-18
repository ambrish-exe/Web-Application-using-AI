# Lost & Found Matcher

## Overview

**Lost & Found Matcher** is a centralized, privacy-first campus web platform that allows students to post descriptions of lost or found items and automatically identifies, scores, and explains potential matches between them.

The project simplifies the process of recovering lost belongings within a college campus by providing a centralized platform where users can report missing items, discover items found by others, verify ownership securely through private claim proof, and manage recovery workflows.

---

## Problem Statement

On college campuses, students frequently lose personal belongings such as ID cards, water bottles, books, wallets, keys, and electronics. Recovering these belongings is difficult because information about lost and found items is often scattered across informal chat groups, departmental offices, notice boards, or disconnected channels.

There is a need for a centralized, structured campus system that lets students report lost and found items and automatically highlights potential matches between reports.

---

## Proposed Solution

**Lost & Found Matcher** addresses this problem by providing a full-stack campus recovery platform powered by Next.js, TypeScript, Tailwind CSS, and Supabase (PostgreSQL, Authentication, and Storage), where users can:

- Post structured descriptions and photos of items they have lost or found.
- Browse, search, and filter active lost and found reports across campus locations.
- Automatically detect and highlight potential matches between lost and found item descriptions using weighted similarity scoring.
- Submit private identifying proof through a claim and recovery workflow without exposing personal contact information publicly.

---

## Objective

To create a simple, secure, and centralized campus-based solution that improves communication between students and makes recovering lost belongings faster, more accurate, and privacy-preserving.

---

## Core Functionality & Implemented Features

- **Landing Page & Live Statistics**: Hero search bar, direct Report Lost / Report Found actions, How It Works overview, recently reported items, and live PostgreSQL metrics.
- **Authentication & User Profiles**: Sign up, sign in, sign out, forgot/reset password flow, profile management, avatar upload, and personal report/claim history.
- **Lost & Found Reporting**: Separate, consistent forms for lost and found items with category selection, campus location suggestions, date validation, distinctive attributes (`color`, `brand`, `model`), and image uploads to Supabase Storage (JPEG, PNG, WebP with MIME, magic-byte signature, and size validation).
- **Browse & Search Directory**: Keyword search, Lost/Found filter, category, location, date range filters, newest/oldest sorting, Grid/List views, and dedicated item detail pages.
- **Automatic Weighted Matching Engine**:
  - Compares Lost reports exclusively against active/matched Found reports (and vice versa).
  - Calculates a 0–100 similarity score with High (`>= 75`), Medium (`>= 52`), and Low (`>= 35`) confidence indicators.
  - Displays score breakdowns, common keywords, and human-readable matching reasons.
  - Excludes claimed, closed, or flagged reports and prevents duplicate match pairs.
- **Claim & Recovery Workflow**: Claimants submit private identifying proof; finders or admins review claims (`pending`, `approved`, `rejected`) without self-approval or reviewer impersonation, and approve recovery securely.
- **In-App Notifications**: Database-backed notifications for newly detected matches, incoming claims, claim decisions, and report status updates.
- **Admin Operations Console**: Role-restricted (`admin` / `moderator`) dashboard to manage reports, review pending claims, moderate flagged content, manage user roles/suspension (`admin` only), and trigger campus-wide match re-scans.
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
│   ├── auth/                # Server session, active-user check, & role helpers
│   ├── data/                # Server queries, service-role profile hydration, & unified mappers
│   ├── matching/            # WeightedTextMatcher engine & matching persistence service
│   ├── notifications/       # Notification creation helper
│   ├── supabase/            # Browser, server, service-role, and storage helpers
│   └── validations/         # Zod schemas, trusted Storage URL checks, & image signature validation
├── types/                   # TypeScript interfaces aligned with PostgreSQL schema
└── proxy.ts                 # Next.js 16 session refresh & protected route guard
supabase/
├── migrations/
│   ├── 0001_initial_schema.sql
│   ├── 0002_harden_public_profiles_view.sql
│   ├── 0003_fix_database_permissions.sql
│   ├── 0004_security_hardening.sql
│   └── 0005_storage_delete_active_users.sql
└── seed.sql
```

---

## How the Matching Algorithm Works

The matching engine (`src/lib/matching/engine.ts`) implements a modular `MatcherProvider` interface (`WeightedTextMatcher`) using genuine text and attribute comparison (no random scores or unimplemented AI claims):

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
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Your Supabase anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only secret key used for `public_profiles` hydration, cross-user match persistence, notifications, and admin actions |
| `NEXT_PUBLIC_APP_URL` | Yes | Application base URL (e.g. `http://localhost:3000`) |
| `MATCH_WEIGHT_NAME` | No | Default `0.30` |
| `MATCH_WEIGHT_DESCRIPTION` | No | Default `0.25` |
| `MATCH_WEIGHT_CATEGORY` | No | Default `0.15` |
| `MATCH_WEIGHT_LOCATION` | No | Default `0.15` |
| `MATCH_WEIGHT_DATE` | No | Default `0.15` |
| `MATCH_MIN_SCORE_THRESHOLD` | No | Default `35` |

> **Security Note:** Never expose `SUPABASE_SERVICE_ROLE_KEY` in client components or commit `.env.local` to version control.

---

## Database Setup (Migrations `0001`–`0005`)

1. Create a new project in [Supabase](https://supabase.com).
2. Open the **SQL Editor** in your Supabase dashboard and run the migrations in exact numerical order:
   1. `supabase/migrations/0001_initial_schema.sql` — Creates all 7 tables (`profiles`, `lost_reports`, `found_reports`, `potential_matches`, `claim_requests`, `notifications`, `content_flags`), `public_profiles` view, indexes, triggers (`updated_at`, `handle_new_user`, `protect_claim_review_integrity`), hardened RLS policies, `SECURITY DEFINER` helpers, and Storage buckets (`item-images`, `avatars`).
   2. `supabase/migrations/0002_harden_public_profiles_view.sql` — Sets `security_invoker = true` on `public.public_profiles` and restricts `SELECT` strictly to `service_role`.
   3. `supabase/migrations/0003_fix_database_permissions.sql` — Grants explicit `schema public`, table, sequence, and column-level privileges to `anon`, `authenticated`, and `service_role` while preserving column-level `UPDATE` restrictions.
   4. `supabase/migrations/0004_security_hardening.sql` — Restricts Supabase Storage `INSERT` uploads to active users (`public.is_active_user(auth.uid())`).
   5. `supabase/migrations/0005_storage_delete_active_users.sql` — Restricts Supabase Storage `DELETE` operations to active users (`public.is_active_user(auth.uid())`).
3. (Optional) See `supabase/seed.sql` for sample queries and promoting an initial admin account (`update public.profiles set role = 'admin', is_active = true where id = '<USER_UUID>';`).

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

### Running Tests, Lint, TypeScript, and Production Build

```bash
npm test             # Runs Vitest unit & route-security tests
npm run lint         # Runs ESLint
npx tsc --noEmit     # Runs TypeScript type checking
npm run build        # Runs production Next.js build
npm start            # Serves the production build locally
```

---

## Deployment on Vercel

1. Push your repository to GitHub.
2. Import the project in [Vercel](https://vercel.com).
3. Add all environment variables from `.env.example` in Vercel Project Settings -> Environment Variables (setting `NEXT_PUBLIC_APP_URL` to your production domain).
4. Add `https://<your-vercel-domain>/auth/callback` (and `http://localhost:3000/auth/callback` for local dev) to **Supabase Authentication -> URL Configuration -> Redirect URLs**, and set your production **Site URL**.
5. Deploy!

---

## Future Scope

- Semantic/embedding-based item matching via the modular `MatcherProvider` interface.
- Visual similarity matching for uploaded item images.
- Institutional SSO / college domain email restriction policies.
- Real-time push or email digest notifications for high-confidence matches.

## Project Status

Core application implemented, tested locally, and ready for deployment once Supabase migrations (`0001`–`0005`) and production environment variables are configured.
