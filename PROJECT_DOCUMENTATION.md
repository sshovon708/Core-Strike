# Core Strike Esports Org. — Project Documentation

> **Generated:** 12/10/2026
> **Last updated:** 12/26/2026
>
> **Status:** Comprehensive technical reference  
> **Repository:** `c:\Users\ADMIN\Core Strike`  
> **Author:** Senior Software Architect / Technical Analyst  
> **Scope:** Complete codebase analysis including all source files, Supabase migrations, configuration, and project planning documents

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Project Goals and Core Objectives](#2-project-goals-and-core-objectives)
3. [Technology Stack](#3-technology-stack)
4. [Complete Project Directory Structure](#4-complete-project-directory-structure)
5. [System Architecture](#5-system-architecture)
6. [Frontend Architecture](#6-frontend-architecture)
7. [Backend Architecture](#7-backend-architecture)
8. [Database Architecture and Relationships](#8-database-architecture-and-relationships)
9. [Authentication and Authorization System](#9-authentication-and-authorization-system)
10. [User Roles and Permission Management](#10-user-roles-and-permission-management)
11. [User Panel: Features and Functionality](#11-user-panel-features-and-functionality)
12. [Admin Panel: Features and Functionality](#12-admin-panel-features-and-functionality)
13. [Core Features and Modules](#13-core-features-and-modules)
14. [Business Logic and Application Rules](#14-business-logic-and-application-rules)
15. [Complete User Workflows](#15-complete-user-workflows)
16. [API Documentation](#16-api-documentation)
17. [Data Flow and State Management](#17-data-flow-and-state-management)
18. [Routing and Navigation](#18-routing-and-navigation)
19. [UI/UX Design System and Components](#19-ui-ux-design-system-and-components)
20. [Security Architecture](#20-security-architecture)
21. [Third-Party Integrations](#21-third-party-integrations)
22. [Environment Variables and Configuration](#22-environment-variables-and-configuration)
23. [Development and Installation Guide](#23-development-and-installation-guide)
24. [Build, Testing, and Deployment Guide](#24-build-testing-and-deployment-guide)
25. [Existing Technical Limitations](#25-existing-technical-limitations)
26. [Incomplete Features and Pending Implementations](#26-incomplete-features-and-pending-implementations)
27. [Known Issues and Potential Risks](#27-known-issues-and-potential-risks)
28. [Technical Debt and Code Quality Observations](#28-technical-debt-and-code-quality-observations)
29. [Future Scalability Considerations](#29-future-scalability-considerations)
30. [Important Technical Decisions and Dependencies](#30-important-technical-decisions-and-dependencies)
31. [Documentation Maintenance](#31-documentation-maintenance)
32. [Verified Implementation Addendum](#32-verified-implementation-addendum)
33. [Detailed Execution Flows](#33-detailed-execution-flows)
34. [Database and RPC Verification Register](#34-database-and-rpc-verification-register)
35. [Architecture Dependency and Impact Map](#35-architecture-dependency-and-impact-map)
36. [Developer Navigation and Change Guide](#36-developer-navigation-and-change-guide)

---

## 1. Project Overview

**Core Strike Esports Org.** is an esports organization focused on **Garena Free Fire**. The website provides an online presence for the organization, its teams, and its members. It is a **Next.js 16** web application with public pages, account and profile flows, wallet features, and a role-protected administration area.

### 1.1 Organization Identity

- **Name:** Core Strike Esports Org.
- **Game Focus:** Garena Free Fire
- **Platform Type:** Tournament management and team registration platform
- **Currency:** Bangladesh Taka (BDT, ৳) — all monetary values stored to two decimal places
- **Timezone:** Asia/Dhaka for registration deadlines and activity grouping
- **Language:** English (site) with Bengali font support (Noto Serif Bengali) and bilingual team member content

### 1.2 Current Product Boundaries

| Boundary                            | Status                                    |
| ----------------------------------- | ----------------------------------------- |
| Password recovery                   | DEFERRED                                  |
| Image upload size limit             | 100 KiB (profile images, wallet receipts) |
| Product behavior not owner-approved | Not added                                 |
| Notifications                       | Approved direction, not implemented       |
| PWA                                 | Planned, not implemented                  |
| Automated test suite                | No dedicated test script                  |

---

## 2. Project Goals and Core Objectives

1. **Provide a responsive public website** and a consistent organization identity.
2. **Let users create accounts** and maintain a team profile with its roster (4 required players, 1 optional 5th player, 1 optional manager).
3. **Provide account-aware services**, including a wallet and administrative tools.
4. **Protect personal information and financial records** through server-side authorization and database policies (Row Level Security).
5. **Support tournament creation, listing, and registration** for Garena Free Fire competitions.
6. **Provide an admin workspace** for tournament management, user management, wallet operations, and content moderation.

### Owner Decision-Making Model

The project follows an owner-approved requirement model:

- **APPROVED:** Explicitly requested or approved by the owner.
- **IMPLEMENTED:** Relevant code or SQL exists in the repository.
- **VERIFIED:** Tested in a stated environment.
- **PENDING:** Owner has not supplied a requirement or decision.
- **DEFERRED:** Intentionally excluded from current release.

---

## 3. Technology Stack

| Layer           | Technology                 | Version                                           | Status                                                     |
| --------------- | -------------------------- | ------------------------------------------------- | ---------------------------------------------------------- |
| Framework       | Next.js App Router         | 16.4.5                                            | In use                                                     |
| Language        | TypeScript                 | 5.x                                               | In use                                                     |
| UI Library      | React                      | 19.3.0                                            | In use                                                     |
| Styling         | Tailwind CSS               | 4.x                                               | In use                                                     |
| Build Tool      | Turbopack                  | —                                                 | In use                                                     |
| Authentication  | Supabase Auth              | @supabase/ssr 0.5.2, @supabase/supabase-js 2.49.0 | In use                                                     |
| Database        | PostgreSQL (via Supabase)  | —                                                 | SQL migrations exist; deployed state requires verification |
| Storage         | Supabase Storage           | —                                                 | profile-images, wallet-receipts, homepage-slides buckets   |
| Hosting         | Vercel                     | —                                                 | Intended deployment platform                               |
| Linting         | ESLint                     | 9.x                                               | In use                                                     |
| Package Manager | pnpm                       | —                                                 | pnpm-lock.yaml present                                     |
| Fonts           | Geist + Noto Serif Bengali | localFont                                         | In use                                                     |

### Previously Listed (Not Integrated)

- **Upstash Redis:** Previously listed in the approved stack; no current application integration was identified.

---

## 4. Complete Project Directory Structure

```
Core Strike/
├── app/                          # Next.js App Router pages and layouts
│   ├── about-us/page.tsx
│   ├── account-suspended/page.tsx
│   ├── admin/                    # Admin panel (role-protected)
│   │   ├── layout.tsx            # Admin shell: auth + role check
│   │   ├── error.tsx
│   │   ├── loading.tsx
│   │   ├── page.tsx              # Admin Overview dashboard
│   │   ├── contact-messages/     # Founder-only contact message inbox
│   │   ├── control/              # Tournament control rooms
│   │   ├── homepage/             # Homepage content management
│   │   ├── phases/[id]           # Phase management directory
│   │   ├── registrations/page.tsx# Registration management (placeholder)
│   │   ├── tournament-lists/     # Tournament directory + archive
│   │   ├── tournaments/          # Tournament CRUD pages
│   │   ├── users/                # User directory & management
│   │   ├── wallets/              # Wallet administration
│   │   └── workspaces/[workspace] # Workspace directory
│   ├── auth/actions.ts           # Sign-in / sign-up server actions
│   ├── contact-us/actions.ts     # Contact form server action
│   ├── contact-us/page.tsx
│   ├── joined-tournaments/page.tsx # User's joined tournament cards
│   ├── joined-tournaments/[id]/page.tsx
│   ├── layout.tsx                # Root layout with SiteShell + Bengali font
│   ├── page.tsx                  # Home page (public)
│   ├── profile/actions.ts        # Profile save server actions
│   ├── profile/page.tsx          # View team profile
│   ├── profile/edit/page.tsx     # Profile section selector
│   ├── profile/edit/[formName]/page.tsx # Individual profile section editor
│   ├── sign-in/page.tsx
│   ├── sign-up/page.tsx
│   ├── tournaments/actions.ts    # Tournament join server action
│   ├── tournaments/page.tsx      # Public tournament listing
│   ├── tournaments/[id]/page.tsx # Tournament details page
│   ├── wallet/actions.ts         # Wallet request / cancel server actions
│   ├── wallet/page.tsx           # Wallet overview
│   ├── wallet/activity/page.tsx
│   ├── wallet/deposit/page.tsx
│   ├── wallet/requests/page.tsx
│   ├── wallet/withdraw/page.tsx
│   ├── privacy-policy/page.tsx   # Draft legal page
│   └── terms-and-conditions/page.tsx # Draft legal page
├── components/                    # React components (~60 files)
│   ├── admin-*                   # Admin panel components
│   ├── wallet-*                  # Wallet components
│   ├── tournament-*              # Tournament components
│   ├── auth-form.tsx
│   ├── profile-form.tsx
│   ├── header.tsx, footer.tsx, site-shell.tsx
│   └── home-hero.tsx, tournament-section.tsx, platform-overview.tsx
├── lib/                          # Server-side libraries
│   ├── about-us/team-data.ts
│   ├── admin-overview.ts
│   ├── admin-wallet-analytics.ts
│   ├── image-upload.ts           # 100 KiB upload limit constant
│   ├── profile.ts                # Profile types, player roles, completion check
│   ├── profile-data.ts           # getOwnProfileData() server function
│   ├── profile-edit.ts           # Profile edit section types/labels
│   ├── supabase/
│   │   ├── config.ts             # Supabase config validation
│   │   ├── server.ts             # Server Supabase client
│   │   ├── browser.ts            # Browser Supabase client
│   │   └── admin.ts              # Admin client with service role key
│   ├── tournament-constants.ts   # Categories, banners, statuses
│   ├── tournament-registration.ts # Tournament team snapshot type
│   └── tournament-types.ts       # Tournament type definition
├── supabase/                     # Database migrations and SQL
│   ├── migrations/
│   │   ├── core/                 # profiles, tournaments, registration, wallet base
│   │   ├── admin/                # roles, access, phases, groups, results
│   │   ├── misc/                 # contact messages, homepage slides
│   │   └── wallet/               # double-entry ledger financial system
│   ├── manual-reset-dev-tournament-wallet-data.sql
│   └── tournament-management-final-update.sql
├── public/                       # Static assets (favicons, images, banners)
├── Fonts/                        # Local font files (Noto Serif Bengali)
├── .env.example                  # Environment variable template
├── .env.local                    # Local environment (secrets, not committed)
├── .gitignore
├── AGENTS.md                     # Next.js agent rules
├── CORE_STRIKE_PROJECT_PLAN.md   # Project plan and status register
├── next.config.ts                # Next.js configuration
├── next-env.d.ts
├── package.json                  # Dependencies and scripts
├── proxy.ts                      # Next.js middleware (route protection)
├── tsconfig.json                 # TypeScript configuration
└── eslint.config.mjs             # ESLint configuration


---

## 5. System Architecture

### 5.1 High-Level Architecture

The application follows a **client-server architecture** with Next.js App Router as the full-stack framework and Supabase as the backend-as-a-service (BaaS) provider.

```

Client (Browser)
React 19 + Tailwind CSS 4 + Next.js App Router
│ HTTPS
▼
Next.js Middleware (proxy.ts)
Route protection: auth, account access, profile completion
│
┌────┴────┐
▼ ▼
Server Components Server Actions
(data loading) (mutations, "use server")
│ │
└────┬────┘
▼
Supabase (PostgreSQL + Auth + Storage)

```

### 5.2 Key Architectural Patterns

1. **Server Components for data loading:** Pages fetch data directly from Supabase on the server using `createClient()` from `@/lib/supabase/server`.

2. **Server Actions for mutations:** Form submissions use `"use server"` functions that call Supabase RPCs or direct table operations.

3. **Database functions (RPC) for business logic:** Complex operations (tournament creation, joining, wallet requests, phase management) are implemented as PostgreSQL functions invoked via `supabase.rpc()`.

4. **Row Level Security (RLS):** Database-level authorization enforced via Supabase policies; hidden UI controls are not authorization boundaries.

5. **Service-role client for admin operations:** `createAdminClient()` uses `SUPABASE_SERVICE_ROLE_KEY` for server-only privileged operations.

6. **Middleware-based route protection:** `proxy.ts` intercepts requests to protected routes, verifies authentication, account access status, and profile completion before allowing access.

### 5.3 Middleware (proxy.ts)

Protects: `/admin/:path*`, `/tournaments/:path*`, `/joined-tournaments/:path*`, `/wallet/:path*`, `/profile/:path*`

**Execution flow:**
1. If path is `/tournaments` (exact), allow through without auth check.
2. Validate Supabase config exists; redirect to `/sign-in` if not.
3. Create server Supabase client and get current user.
4. If no user, redirect to `/sign-in`.
5. Check `user_account_access` status; redirect suspended/banned users to `/account-suspended`.
6. For routes requiring complete profile: verify team profile exists and is complete via `isProfileComplete()`.
7. Redirect incomplete profiles to `/profile/edit`.


## 6. Frontend Architecture

### 6.1 Layout Structure

**Root Layout** (`app/layout.tsx`):
- Wraps all pages in `SiteShell`
- Loads `Noto Serif Bengali` local font variable
- Sets metadata: title "Core Strike Esports Org.", description "Garena Free Fire tournament management platform"
- Favicon set (16x16, 32x32, 192x192, 512x512, apple-touch-icon)

**Admin Layout** (`app/admin/layout.tsx`):
- Server component that verifies authentication and role
- Allowed roles: `founder`, `admin`, `moderator`
- Redirects unauthenticated users to `/sign-in`
- Redirects non-admin roles to `/tournaments`
- Wraps children in `AdminPanelShell`

### 6.2 Page Categories

| Category | Routes | Authentication |
|----------|--------|----------------|
| Public | `/`, `/sign-in`, `/sign-up`, `/about-us`, `/contact-us`, `/privacy-policy`, `/terms-and-conditions`, `/account-suspended` | None (mostly) |
| User | `/profile`, `/profile/edit`, `/wallet`, `/tournaments`, `/tournaments/[id]`, `/joined-tournaments` | Required + profile completion |
| Admin | `/admin/*` | Required + founder/admin/moderator role |

### 6.3 State Management

- **Server state:** Fetched directly from Supabase in Server Components; no client-side state management library
- **Form state:** Handled via Next.js Server Actions with `formState` pattern
- **URL state:** Search params for pagination, period selection, section navigation
- **No global client state:** All data is fetched per-page from the server

### 6.4 Component Organization

Components are organized in a flat `components/` directory with naming conventions:
- `admin-*` — Admin panel components
- `wallet-*` — Wallet components
- `tournament-*` — Tournament components
- `auth-form.tsx`, `profile-form.tsx` — Forms
- `header.tsx`, `footer.tsx`, `site-shell.tsx` — Layout chrome

## 7. Backend Architecture

### 7.1 Supabase Client Configuration

**`lib/supabase/config.ts`** — `getSupabaseConfig()`:
- Reads `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Returns `null` if either is missing or starts with `"your_"`
- Used by all client creators to validate configuration before creating clients

**`lib/supabase/server.ts`** — `createClient()`:
- Creates a server-side Supabase client using Next.js cookies
- Also exports `createClientForRouteHandler()` for route handlers

**`lib/supabase/browser.ts`** — `createClient()`:
- Creates a browser-side Supabase client

**`lib/supabase/admin.ts`** — `createAdminClient()`:
- Server-only (imports `server-only`)
- Uses `SUPABASE_SERVICE_ROLE_KEY` (never exposed to client)
- Returns `null` if config or service role key is missing/placeholder

### 7.2 Server Actions (Mutation Layer)

| File | Key Actions | Purpose |
|------|-------------|---------|
| `app/auth/actions.ts` | `signInAction`, `signUpAction` | Email/password authentication |
| `app/tournaments/actions.ts` | `joinTournamentAction` | Tournament registration |
| `app/wallet/actions.ts` | `createWalletRequestAction`, `cancelWalletWithdrawalAction` | Deposit/withdrawal requests |
| `app/profile/actions.ts` | `saveProfileSectionAction`, `saveProfileAction` | Team profile and roster management |
| `app/admin/tournaments/new/actions.ts` | `saveTournamentAction`, `manageTournamentAction` | Tournament CRUD |
| `app/admin/users/actions.ts` | `setUserRoleAction`, `setUserSuspensionAction`, `setUserBanAction`, etc. | User administration |
| `app/admin/wallets/actions.ts` | `topUpWalletAction`, `reviewWalletRequestAction`, `reviewLegacyWithdrawalAction` | Wallet administration |
| `app/admin/control/actions.ts` | Phase/group/merge management actions | Tournament phase control |

### 7.3 Database Functions (RPC Layer)

Complex business logic is implemented as PostgreSQL functions with `SECURITY DEFINER` and granular `REVOKE`/`GRANT` permissions. Key functions include `save_my_profile`, `create_tournament`, `join_tournament`, `cancel_tournament`, `create_wallet_request_v2`, `admin_update_wallet_request`, `admin_adjust_wallet`, `add_tournament_phase`, `publish_tournament_group_results`, `admin_overview_metrics`, and many more.


## 8. Database Architecture and Relationships

### 8.1 Entity Relationship Summary

```

auth.users --> teams (owner) --> players (slots 1-5)
auth.users --> user_roles (role: founder/admin/moderator)
auth.users --> user_account_access (status: active/suspended/banned)
auth.users --> wallets (balance)
auth.users --> wallet_transactions (ledger)
auth.users --> wallet_requests (deposit/withdrawal)
tournaments --> tournament_registrations --> teams
tournaments --> tournament_phases --> tournament_groups
tournament_groups --> tournament_group_matches --> tournament_group_match_results
tournament_phases --> tournament_phase_merges --> tournament_group_matches
wallet_requests --> wallet_transactions

```

### 8.2 Core Tables (Public Schema)

| Table | Description | Key Columns | RLS |
|-------|-------------|-------------|-----|
| `teams` | Team profile | id, owner_id, team_name, team_tag, logo_path, social_link | Yes |
| `players` | Player roster (slots 1-5) | id, team_id, slot, full_name, game_uid, in_game_name, role, whatsapp_number, email, image_path | Yes |
| `managers` | Optional team manager | team_id (PK), full_name, whatsapp_number, phone_number, email | Yes |
| `user_roles` | Role assignment | user_id (PK), role (founder/admin/moderator) | Yes |
| `user_account_access` | Account access status | user_id (PK), status (active/suspended/banned) | Yes |
| `tournaments` | Tournament catalog | id, category, name, entry_fee, prize_money, team_slots, registration_closes_at, status, serial_number, archived_at | Yes |
| `tournament_registrations` | Team registration | id, tournament_id, team_id, owner_id, team_snapshot (jsonb), entry_fee, status | Yes |
| `wallets` | User wallet | user_id (PK), balance, reserved_balance, frozen_balance, status | Yes |
| `wallet_transactions` | Wallet ledger | id, user_id, transaction_type, amount, balance_after, wallet_request_id, tournament_registration_id | Yes |
| `wallet_requests` | Deposit/withdrawal requests | id, user_id, request_type, amount, payment_method, account_number, status, screenshot_path | Yes |

### 8.3 Admin Tables

| Table | Description |
|-------|-------------|
| `tournament_phases` | Qualify, Knockout, League, Grand Final phases |
| `tournament_groups` | Groups within phases with capacity, room credentials |
| `tournament_group_matches` | Match records within groups or merges |
| `tournament_group_match_results` | Per-team match results (position, 4 player kills) |
| `tournament_phase_group_entries` | Team-to-group phase assignments |
| `tournament_phase_merges` | League merge group pairings (group A vs group B) |
| `featured_tournaments` | Up to 5 featured tournaments for homepage |
| `contact_messages` | Contact form submissions (Founder-only access) |
| `homepage_slides` | Up to 5 homepage slider images |

### 8.4 Wallet Financial Tables (Double-Entry Ledger)

| Table | Description |
|-------|-------------|
| `wallet_financial_accounts` | Chart of accounts |
| `wallet_journal_transactions` | Immutable journal transactions |
| `wallet_journal_entries` | Journal entry lines (debit/credit, must balance) |
| `wallet_request_events` | Wallet request status change log |
| `wallet_admin_audit_log` | Admin wallet action audit log |
| `wallet_reconciliation_runs` | Reconciliation run records |
| `wallet_alert_settings` | Security alert configuration |
| `wallet_security_alerts` | Security alerts |
| `wallet_failed_attempts` | Failed wallet operation attempts |
| `wallet_adjustment_rules` | Allowed adjustment reason codes |
| `wallet_reconciliation_items` | Reconciliation mismatch items |
| `wallet_operation_keys` | Idempotency key store |

### 8.5 Storage Buckets

| Bucket | Public | Size Limit | MIME Types | Purpose |
|--------|--------|------------|------------|---------|
| `profile-images` | No | 100 KiB | png, jpeg, webp | Team and player images |
| `wallet-receipts` | No | 100 KiB | png, jpg, webp | Payment screenshot uploads |
| `homepage-slides` | Yes | 100 KiB | png, jpg, webp | Homepage slider images |

### 8.6 Key Schema Details

**Tournament Categories:** Scrim, Blast, Weekly Series, Monthly Series, Tier-1, Tier-2, Tier-3

**Tournament Statuses:** draft, open, full, closed, in_progress, completed, cancelled

**Player Roles:** Rusher, Bomber, Supporter, Sniper, Rifler

**Account Access Statuses:** active, suspended, banned

**Wallet Request Types:** deposit, withdrawal

**Wallet Request Statuses:** pending, approved, processing, completed, rejected, cancelled

**Currency:** BDT (numeric(12, 2)), Timezone: Asia/Dhaka


## 9. Authentication and Authorization System

### 9.1 Authentication Flow

**Sign-Up** (`app/auth/actions.ts` → `signUpAction`):
1. Validates email format and password presence
2. Validates password confirmation matches
3. Calls `supabase.auth.signUp()` with email/password
4. If no session returned (email confirmation enabled), informs user
5. If session created, redirects to `/profile/edit`
6. Revalidates `/` layout

**Sign-In** (`app/auth/actions.ts` → `signInAction`):
1. Validates email and password
2. Calls `supabase.auth.signInWithPassword()`
3. Checks `user_account_access` status; suspended accounts are signed out and rejected. Banned accounts are not rejected by this action directly; proxy and database platform guards block later access
4. On success, revalidates `/` layout and returns `{ success: true }`

**Password Reset:** DEFERRED — not implemented.

### 9.2 Authorization Checks

**Middleware** (`proxy.ts`):
- Protects `/admin`, `/tournaments`, `/joined-tournaments`, `/wallet`, `/profile` routes
- Verifies Supabase Auth session
- Checks `user_account_access` status (suspended/banned)
- Verifies profile completion for service routes
- Redirects appropriately with cookie preservation

**Admin Layout** (`app/admin/layout.tsx`):
- Server component that checks authentication
- Requires role: `founder`, `admin`, or `moderator`
- Redirects unauthorized users to `/tournaments` or `/sign-in`

**Database-Level Authorization:**
- RLS policies on all tables
- `SECURITY DEFINER` functions for privileged operations
- Role check functions: `private.can_manage_tournaments()`, `private.is_tournament_admin()`, `private.is_wallet_admin()`, `private.is_founder()`, `private.is_platform_access_blocked()`

### 9.3 Session Handling

- Supabase Auth cookies managed via `@supabase/ssr` `createServerClient`
- Middleware refreshes sessions on protected routes
- Server Actions use the same server client for consistent session handling
- No JWT handling in application code; all auth delegated to Supabase

## 10. User Roles and Permission Management

### 10.1 Role Hierarchy

| Role | Description | Key Capabilities |
|------|-------------|------------------|
| **Founder** | Highest privilege | All admin operations + Founder-only: contact messages, homepage slides, featured tournaments, legacy payout review, role assignment, account suspension |
| **Admin** | Administrative operations | Tournament management, wallet requests review, user management (except Founder roles), wallet top-ups |
| **Moderator** | Limited administration | Tournament management (draft/open switching only), limited user directory view (no private contact details) |
| **User** | Regular user | Own profile, wallet, tournament registration, joined tournaments view |

### 10.2 Role Enforcement

**Database functions:**
- `private.is_founder()` — Founder or Admin (note: function name is misleading; includes admin)
- `private.is_tournament_admin()` — Founder or Admin
- `private.can_manage_tournaments()` — Founder, Admin, or Moderator
- `private.is_wallet_admin()` — Founder or Admin
- `private.is_platform_access_blocked()` — Checks suspended/banned status

**Application-level checks:**
- Admin layout: founder/admin/moderator required
- Individual pages: specific role checks (e.g., Founder-only for contact messages)
- Server Actions: role verification before executing mutations

### 10.3 Account Access States

| State | Description | Effect |
|-------|-------------|--------|
| `active` | Normal account | Full platform access |
| `suspended` | Temporarily blocked | Cannot sign in (876000h ban via Supabase Auth), cannot use platform services |
| `banned` | Platform banned | Cannot sign in, cannot use platform services |

**Suspension flow:** Founder-only action. Calls `admin_set_user_account_access()` RPC with `p_decision: 'suspend'`. Updates `user_account_access` table. Calls `auth.admin.updateUserById()` with `ban_duration: '876000h'`. On failure, rolls back.

**Ban flow:** Admin or Founder (Admin cannot ban another Admin). Updates `user_account_access` status to `banned`. Calls `auth.admin.updateUserById()` with `ban_duration: 'none'` (preserves sign-in but blocks platform services at application level).


## 11. User Panel: Features and Functionality

### 11.1 Public Pages

| Page | Path | Description |
|------|------|-------------|
| Home | `/` | Organization homepage with slider, featured tournaments, platform overview, global ranking |
| Sign In | `/sign-in` | Email/password sign-in form |
| Sign Up | `/sign-up` | Email/password sign-up with confirmation, auto-signs in and redirects to profile edit |
| About Us | `/about-us` | Organization and team member information (bilingual content) |
| Contact Us | `/contact-us` | Contact form with name, email, WhatsApp, subject, message |
| Privacy Policy | `/privacy-policy` | Draft legal page (owner review required) |
| Terms & Conditions | `/terms-and-conditions` | Draft legal page (owner review required) |
| Account Suspended | `/account-suspended` | Explains restricted account access |
| Tournaments | `/tournaments` | Public tournament listing with search, category filter, registration summaries |
| Tournament Details | `/tournaments/[id]` | Tournament details page |

### 11.2 User Pages (Authenticated)

| Page | Path | Description |
|------|------|-------------|
| Profile | `/profile` | View team profile, wallet balance, tournament count |
| Profile Edit | `/profile/edit` | Section-based profile editor (team, players 1-5, manager) |
| Profile Section Edit | `/profile/edit/[formName]` | Individual section editor with image upload |
| Wallet | `/wallet` | Wallet overview: balance, deposit/withdraw buttons, recent requests, recent activity |
| Wallet Deposit | `/wallet/deposit` | Deposit request form |
| Wallet Withdraw | `/wallet/withdraw` | Withdrawal request form |
| Wallet Activity | `/wallet/activity` | Full transaction history |
| Wallet Requests | `/wallet/requests` | All wallet requests with status |
| Joined Tournaments | `/joined-tournaments` | User's registered tournaments with room access cards |
| Joined Tournament Detail | `/joined-tournaments/[id]` | Individual joined tournament page |

### 11.3 Team Profile Structure

A profile represents one team account:

- **Team fields:** team_name, team_tag, logo_path, social_link
- **Players (slots 1-5):** full_name, game_uid, in_game_name, role (Rusher/Bomber/Supporter/Sniper/Rifler), whatsapp_number, email, image_path
  - Slots 1-4 required; slot 5 optional
  - Slot 1 designated as IGL (In-Game Leader)
- **Manager (optional):** full_name, whatsapp_number, phone_number, email

**Profile completion** (`lib/profile.ts` → `isProfileComplete()`):
- Team: team_name, team_tag, logo_path, social_link all non-empty
- Players 1-4: all fields non-empty, valid role, image_path present
- Player 5 and manager: optional

**Image storage:** Private Supabase Storage bucket `profile-images`, organized as `{userId}/team/{uuid}.{ext}` and `{userId}/players/{uuid}.{ext}`. Access via signed URLs (60-minute expiry).

**Server validation** (`save_my_profile()` RPC):
- Validates team fields, player fields, role enum, image path format (`^{userId}/team/` or `^{userId}/players/`)
- Enforces slots 1-4 required, slots 1-5 unique
- Upserts teams, deletes and recreates players, upserts managers

### 11.4 Wallet Features

**User wallet page** (`app/wallet/page.tsx`):
- Displays available balance
- Quick actions: Deposit, Withdraw
- Recent requests list (last 20)
- Recent activity list (last 50 transactions)

**Deposit flow** (`app/wallet/actions.ts` → `createWalletRequestAction`):
1. Validates amount (BDT 50-10,000,000, 2 decimals), payment method (bKash/Nagad), account number (Bangladesh mobile format `01[3-9]XXXXXXXX`), transaction reference, screenshot path
2. Verifies user authentication and account access status
3. Calls `create_wallet_request_v2()` RPC with idempotency key
4. On success: revalidates wallet paths, returns success message

**Withdrawal flow:**
1. Same validation as deposit (minimum BDT 100)
2. Checks wallet balance sufficiency in database function
3. On creation, debits wallet immediately (reserved balance)
4. On admin rejection, refunds to wallet

**Wallet request statuses:** pending → approved/rejected/processing/completed/cancelled

### 11.5 Tournament Features

**Public listing** (`app/tournaments/page.tsx`):
- Shows tournaments with status not in (draft, cancelled)
- Displays category, serial number, name, entry fee, team slots, registration close date, prize money, banner
- Shows joined team count and names from `get_tournament_registration_summary()`
- Marks expired tournaments
- Service access states: ready, unavailable, profile-incomplete, signed-out

**Tournament join flow** (`app/tournaments/actions.ts` → `joinTournamentAction`):
1. Validates tournament ID format, idempotency key, team snapshot JSON, entry fee, rules agreement, terms agreement
2. Verifies user authentication, account access, team profile completion
3. Calls `join_tournament_idempotent()` RPC, which claims the operation key and delegates to the legacy `join_tournament()` implementation
4. On success: revalidates `/tournaments`, `/joined-tournaments`, `/wallet`, `/admin`
5. On insufficient balance: offers direct deposit form link

**Joined tournaments** (`app/joined-tournaments/page.tsx`):
- Lists user's registrations with tournament details
- For Blast/Scrim categories: shows room access card (room ID/password visible 10 minutes before scheduled match)
- For standard categories: "Open tournament" link to detail page
- Shows entry fee paid, joined date, team snapshot


## 12. Admin Panel: Features and Functionality

### 12.1 Admin Layout and Shell

**`app/admin/layout.tsx`**: Server component that serves as the admin panel's authentication gateway and role enforcement point. Its execution flow is:

1. **Authentication Verification**: Checks for a valid Supabase Auth session. If no user is logged in, redirects to `/sign-in` while preserving the intended destination path via cookies.

2. **Role Fetching and Validation**: Queries the `public.user_roles` table to determine the authenticated user's role. Only three roles are allowed access: `founder`, `admin`, and `moderator`. Users with any other role are redirected to `/tournaments`.

3. **Session Revalidation**: Uses `@supabase/ssr` `createServerClient` to refresh session cookies, ensuring fresh authentication state.

4. **Role-Based Rendering**: Passes the user's role to `AdminPanelShell`, which conditionally renders UI elements and navigation options based on privileges.

5. **Security Enforcement**: All admin routes are protected by this layout component, making it the first line of defense against unauthorized access. Individual pages and Server Actions perform additional role checks as needed.

**`AdminPanelShell`** (shared admin UI wrapper) provides:
- Consistent top navigation bar with role-appropriate menu items
- Sidebar with quick links to admin workspaces
- Page header with user role indicator and logout button
- Global error boundary and loading states
- Breadcrumbs reflecting the admin hierarchy

### 12.2 Admin Pages and Capabilities (Expanded)

The admin panel includes the following role-protected management pages and workspaces:

| # | Page | Path | Required Role(s) | Description |
|---|------|------|------------------|-------------|
| **1** | **Admin Overview** | `/admin` | Founder / Admin / Moderator | Dashboard with metrics, recent activity, charts. Shows total teams, users, wallet summaries, recent tournaments, and chart visualizations. |
| **2** | **Tournament Lists** | `/admin/tournament-lists` | Founder / Admin / Moderator | Paginated tournament directory with URL-backed server-side search, category/status filters, matching result counts, and pagination that preserves filters. Archive access is limited to Founders and Admins; high-level tournament metrics live on `/admin/tournaments`. |
| **3** | **Tournament Archive** | `/admin/tournaments/archive` | Founder / Admin | Archived (cancelled) tournaments view with preservation data and restoration options. |
| **4** | **Create Tournament** | `/admin/tournaments/new` | Founder / Admin / Moderator | Tournament creation form with category, banner, name, fees, slots, deadline, details, rules, and status selection. |
| **5** | **Edit Tournament** | `/admin/tournaments/[id]/edit` | Founder / Admin / Moderator | Tournament editing with status transition rules, category change handling, and draft/delete/cancel options. |
| **6** | **Tournament Control** | `/admin/tournament-lists/control/[id]` | Founder / Admin / Moderator | Tournament control workspace for phase management, group creation, room credentials, and team assignments. |
| **7** | **Result Entry** | `/admin/tournament-lists/control/[id]/results/[kind]/[resultId]` | Founder / Admin / Moderator | Group/merge result entry with 12-team position and kill count validation, then publication. |
| **8** | **Users Overview** | `/admin/users` | Founder / Admin / Moderator (limited) | User KPI cards with signup trends, daily account-status snapshots, and the user directory with role changes, suspension, banning, and profile editing. |
| **9** | **Users Analytics** | `/admin/users/analytics` | Founder / Admin | Reserved analytics page; content to be defined. |
| **10** | **Wallet Requests** | `/admin/wallets` | Founder / Admin | Wallet request review and top-up with approval/rejection/cancellation workflow. |
| **11** | **Wallet Analytics** | `/admin/wallets/analytics` | Founder / Admin | Wallet analytics, reconciliation, alerts, and financial accounts dashboard. |
| **12** | **Contact Messages** | `/admin/contact-messages` | Founder | Contact message inbox (delete only) with rate-limiting info (3 per 10 min per email). |
| **13** | **Featured Tournaments** | `/admin/homepage/featured` | Founder | Homepage featured tournament selection from up to 5 slots. |
| **14** | **Homepage Slides** | `/admin/homepage/slides` | Founder | Homepage slider management with up to 5 images, positions, active/inactive toggles, and destination URLs. |

The **Tournament Overview** at `/admin/tournaments` is the tournament dashboard entry point. It summarizes tournament statuses, shows archived totals only to Admins and Founders, and lists up to six open tournaments ordered by registration deadline. The registration watch flags deadlines within 48 hours and registrations at 80% capacity or higher. Search, filters, and full tournament management remain on `/admin/tournament-lists`.
\n\n### 12.3 Admin Capabilities by Role\n\n| Capability | Founder | Admin | Moderator |\n|------------|---------|-------|-----------|\n| View Admin Panel | ✅ | ✅ | ✅ |\n| View tournament lists | ✅ | ✅ | ✅ |\n| Create tournaments | ✅ | ✅ | ✅ |\n| Edit tournaments (draft/open) | ✅ | ✅ | ✅ (draft↔open only) |\n| Cancel tournaments | ✅ | ✅ | ❌ |\n| Publish drafts | ✅ | ✅ | ✅ |\n| Delete drafts | ✅ | ✅ | ✅ |\n| Archive cancelled | ✅ | ✅ | ❌ |\n| Manage phases/groups | ✅ | ✅ | ✅ |\n| Publish results | ✅ | ✅ | ✅ |\n| View user directory | ✅ | ✅ | ✅ (limited) |\n| Change user roles | ✅ | ❌ | ❌ |\n| Suspend/restore accounts | ✅ | ❌ | ❌ |\n| Ban/unban accounts | ✅ | ✅ | ❌ |\n| Edit user profiles | ✅ | ❌ | ❌ |\n| Review wallet requests | ✅ | ✅ | ❌ |\n| Top-up wallets | ✅ | ✅ | ❌ |\n| Review legacy withdrawals | ✅ | ❌ | ❌ |\n| Manage contact messages | ✅ | ❌ | ❌ |\n| Manage homepage slides | ✅ | ❌ | ❌ |\n| Manage featured tournaments | ✅ | ❌ | ❌ |\n\n**Role Enforcement Notes**:\n- Page-level authorization is implemented in `app/admin/layout.tsx`, which controls navigation visibility and basic access\n- Mutations (Server Actions) perform additional role queries or call SQL RPC private helpers (e.g., `private.is_founder()`, `private.is_tournament_admin()`, `private.is_wallet_admin()`)\n- Row Level Security (RLS) policies on database tables add a second layer of authorization\n- The result is **redundant enforcement**: navigation may hide an option, but even if accessed directly, the SQL/RPC layer blocks unauthorized operations\n- **Important**: `private.is_founder()` in later migrations checks for `role in ('founder', 'admin')` — despite the name, it includes Admin role. Callers must verify function-by-function behavior.\n- Moderators have limited user directory view: can see roles and status but cannot access private contact details or perform administrative actions\n


## 13. Core Features and Modules

### 13.1 Team Profile Module

**Files:** `app/profile/*`, `lib/profile.ts`, `lib/profile-data.ts`, `lib/profile-edit.ts`, `supabase/migrations/core/202611180001_core_profile.sql`, `supabase/migrations/core/202611180002_core_profile_completion.sql`

**Features:**
- Team creation and editing (section-based)
- Player roster management (slots 1-5)
- Manager profile (optional)
- Image upload with verification (signed URL check against storage)
- Profile completion validation (server and client)
- Private image storage with owner-scoped RLS policies

### 13.2 Tournament Management Module

**Files:** `app/tournaments/*`, `app/admin/tournaments/*`, `app/admin/control/*`, `lib/tournament-constants.ts`, `lib/tournament-types.ts`, `lib/tournament-registration.ts`, all core/admin tournament migrations

**Features:**
- Tournament creation with category, banner (static selection from 3 options), entry fee, prize money, team slots, registration deadline, details, rules
- Status lifecycle: draft → open → full/closed → in_progress/completed/cancelled
- Per-category serial number assignment with advisory locks
- Tournament publishing, cancellation (with refunds), archiving
- Phase management: Qualify, Knockout, League, Grand Final (standard tournaments only)
- Group creation with capacity and advancing slots
- Room credentials management (ID/password)
- Match result publication with standings calculation
- Phase progression (advancing qualifiers to next phase)
- League merge groups for League Stage
- Grand Final room setup (group-less final phase)

**Tournament Categories and Phase Rules:**
- **Standard tournaments** (Tier-1, Tier-2, Tier-3, Weekly Series, Monthly Series): Full phase structure (Qualify → Knockout → League → Grand Final)
- **Blast/Scrim:** Single "Tournament Room" group, no phases, auto-created on tournament insert

### 13.3 Wallet Module

**Files:** `app/wallet/*`, `app/admin/wallets/*`, `lib/admin-wallet-analytics.ts`, all wallet migrations

**Features:**
- Wallet balance display
- Deposit requests (bKash/Nagad, min BDT 50, requires transaction ID + screenshot)
- Withdrawal requests (min BDT 100, balance check)
- Request status tracking (pending, approved, processing, completed, rejected, cancelled)
- Admin review workflow with notes
- Manual wallet adjustments (reason-coded, idempotent, audit logged)
- Double-entry journal ledger (immutable)
- Wallet analytics: daily ledger, daily requests, failure tracking
- Security alerts and reconciliation
- Financial accounts (chart of accounts with debit/credit normal balances)

### 13.4 User Management Module

**Files:** `app/admin/users/*`, `supabase/migrations/admin/202611180008_admin_role_hierarchy.sql`, `202611180009_admin_user_platform_access.sql`, `202611180010_admin_user_management_permissions.sql`, `202611180011_admin_user_management.sql`, `202612150001_admin_user_kpi_snapshots.sql`

**Features:**
- User directory with pagination
- Daily account-status snapshots for active/restricted user KPI trends
- Role assignment (Founder only; cannot change Founder roles)
- Account suspension/restore (Founder only)
- Account ban/unban (Admin+; Admin cannot ban another Admin)
- Email and password updates (Founder only; Founder can only change own)
- Profile editing for any user (Founder only, via service-role RPC)
- Account access status tracking (suspended_before_ban, updated_by, updated_at)

### 13.5 Content Management Module

**Files:** `app/admin/contact-messages/*`, `app/admin/homepage/*`, `supabase/migrations/misc/202611180006_misc_contact_messages.sql`, `202611180015_misc_homepage_slides.sql`, `202611180014_admin_featured_tournaments.sql`

**Features:**
- Contact form submission (rate-limited: 3 per 10 minutes per email)
- Founder-only contact message inbox with deletion
- Homepage slider: up to 5 slides, positioning, active/inactive, destination URL
- Featured tournaments: up to 5, Founder-only selection


## 14. Business Logic and Application Rules

### 14.1 Currency and Time

- **Currency:** Bangladesh Taka (BDT, ৳), stored as `numeric(12, 2)`
- **Timezone:** Asia/Dhaka for registration deadlines and daily activity grouping
- **Amount limits:** 0.01 to 10,000,000 BDT, two decimal places

### 14.2 Tournament Rules

1. **Serial numbers:** Assigned per-category when tournament status changes to `open`; monotonic per-category counters with transaction-level advisory locks
2. **Draft tournaments:** No serial number; serial assigned on publish
3. **Category change:** If a non-draft tournament changes category, serial is reassigned in the new category
4. **Status transitions:** Moderators can only switch between draft and open; Admins/Founders can set any status
5. **Cancelled tournaments:** Cannot be edited; can be archived (preserves registration/wallet history)
6. **Registration closure:** Automatic when deadline passes or slots filled; manual `close_expired_tournament_registrations()` RPC
7. **Blast/Scrim:** Single group "Tournament Room", no phase structure, 12-team groups not enforced
8. **Grand Final:** A trigger in `202611210001_admin_tournament_groups_and_rooms.sql` inserts a final phase named `Final` for newly inserted or recategorized non-Blast/non-Scrim tournaments when none exists. Later migrations convert its room setup to a group-less Grand Final, and the final migration set should be verified against the deployed database

### 14.3 Registration Rules

1. Profile must be complete (team + 4 players) before joining
2. Account must not be suspended/banned
3. Entry fee must be payable from wallet balance
4. One registration per team per tournament; one per owner per tournament
5. Registration closes when deadline passes or slots fill
6. Atomic: registration + wallet debit happen in single transaction
7. Tournament status changes to `full` when slots are exhausted
8. Team snapshot stored separately from main profile (never overwrites main profile)

### 14.4 Wallet Rules

1. **Minimum deposit:** BDT 50
2. **Minimum withdrawal:** BDT 100
3. **Maximum amount:** BDT 10,000,000 per request
4. **Deposit rate limit:** 10 minutes between deposit requests per user
5. **Duplicate transaction reference:** Rejected for deposits (unique index on lower(transaction_reference))
6. **Withdrawal balance check:** Must have sufficient available balance
7. **Withdrawal reserve:** Balance is debited immediately on request creation; refunded on rejection/cancellation
8. **Frozen wallets:** Credits go to frozen_balance; debits require Founder override; cannot join tournaments
9. **Idempotency:** All wallet mutations use idempotency keys to prevent duplicate processing
10. **Immutable ledger:** Wallet transactions and journal entries cannot be updated or deleted (database triggers reject mutations)

### 14.5 Phase and Group Rules

1. **Phase order:** Qualify → Knockout → League → Grand Final (enforced by application logic and database functions)
2. **Grand Final:** A tournament insert/category-change trigger attempts to insert a final phase for standard tournaments. The exact phase name and existing/duplicate handling depend on the applied migration set; the group-less Grand Final behavior is implemented in `202611240001_admin_group_less_grand_final.sql`
3. **Blast/Scrim:** No phases; no standard groups
4. **Group capacity:** Configurable by SQL/UI; the repository does not impose a universal 12-team qualifying or 6-team league group capacity
5. **Advancing slots:** Configurable per group (0 to capacity)
6. **League Stage:** Merge combinations are based on the configured groups. The repository does not impose an unconditional 18-team or 3-group league-size rule
7. **Result publication:** Requires exactly 12 teams per group with positions 1-12 and kills 0-9999 per player
8. **Standings calculation:** Position points (12/9/8/7/6/5/4/3/2/1/0) + kill points; tie-breaks: Booyah count, kills, last match position, team name, registration ID
9. **Phase advancement:** Automatic after all groups in a phase have published results; qualifiers assigned randomly to next phase groups respecting capacity

### 14.6 Account Access Rules

1. Suspended/banned users cannot use any platform services (database triggers block writes)
2. Suspension: Founder only; 876000h Supabase Auth ban + `user_account_access` status
3. Ban: Admin or Founder; `user_account_access` status = `banned` (sign-in preserved, platform blocked)
4. Unban: Restores to previous status (suspended or active)
5. Founder accounts cannot be modified through the application (SQL only)


## 15. Complete User Workflows

### 15.1 User Registration and Profile Completion

```

User visits /sign-up
→ Submits email, password, confirmation
→ Supabase Auth creates account + session
→ Redirects to /profile/edit
→ User completes team section (name, tag, logo, social link)
→ User completes player sections 1-4 (required) + optional player 5 and manager
→ Images uploaded to private storage, paths verified against storage
→ save_my_profile() RPC validates and persists
→ Profile marked complete
→ User can now access /tournaments, /wallet, /joined-tournaments

```

### 15.2 Tournament Registration Flow

```

User browses /tournaments (public listing)
→ Clicks "Join Now" on an open tournament
→ Enters join flow at /tournaments/[id]/join-flow
→ Reviews/edits team snapshot (team name, tag, players)
→ Payment verification: entry fee shown, wallet balance checked
→ Agrees to tournament rules and Terms & Conditions
→ Submits with idempotency key
→ join_tournament_idempotent() RPC claims the operation key and calls join_tournament(): validates profile, checks balance, creates registration, debits wallet
→ On success: redirects to /joined-tournaments
→ On insufficient balance: offers deposit link

```

### 15.3 Wallet Deposit Flow

```

User navigates to /wallet/deposit
→ Selects payment method (bKash/Nagad)
→ Enters amount (min BDT 50), account number, transaction ID
→ Uploads payment screenshot to storage
→ Submits with idempotency key
→ create_wallet_request_v2() RPC: validates, checks for duplicates, creates request
→ Request status: pending
→ Admin reviews at /admin/wallets
→ Admin approves: wallet balance credited, transaction recorded
→ Admin rejects: request marked rejected, user notified

```

### 15.4 Wallet Withdrawal Flow

```

User navigates to /wallet/withdraw
→ Enters amount (min BDT 100), account number
→ Submits with idempotency key
→ create_wallet_request_v2() RPC: validates balance, debits wallet immediately (reserved), creates request
→ Request status: pending
→ User can cancel if still pending (funds returned to wallet)
→ Admin reviews: approves (marked completed), rejects (funds refunded), or starts processing/completes with payout reference
→ Founder reviews legacy withdrawals (unverified payouts)

```

### 15.5 Admin Tournament Management Flow

```

Admin navigates to /admin/tournaments/new
→ Fills tournament form (category, banner, name, fees, slots, deadline, details, rules)
→ Selects status: draft or open
→ Submits → create_tournament() RPC with serial assignment (if open)
→ Redirects to /admin/tournament-lists
→ Admin can edit, publish, cancel, or archive tournaments
→ For standard tournaments: adds phases (Qualify, Knockout, League)
→ Creates groups per phase with capacity and advancing slots
→ Assigns teams to groups manually
→ Sets room credentials and schedules
→ Publishes match results → standings calculated automatically
→ Advances qualifiers to next phase
→ Grand Final setup: room credentials, scheduled time

```

### 15.6 Admin User Management Flow

```

Admin/Founder navigates to /admin/users
→ Views paginated user directory with roles and account status
→ Founder can: change roles (user/admin/moderator), suspend/restore, ban/unban, update email/password, edit profiles
→ Admin can: ban/unban (not another Admin), view directory
→ Moderator can: view directory (limited, no private contact details)
→ All actions validated server-side with role checks

```


## 16. API Documentation

The application does not expose a REST API. All data access and mutations occur through:

1. **Direct Supabase client queries** (Server Components) — `select`, `insert`, `update`, `delete` on tables
2. **Supabase RPC calls** (Server Actions) — PostgreSQL functions invoked via `supabase.rpc()`
3. **Next.js Server Actions** — Form submission handlers with `formState` pattern

### 16.1 Key RPC Functions

| Function | Parameters | Returns | Description |
|----------|-----------|---------|-------------|
| `save_my_profile` | team_name, team_tag, logo_path, social_link, players (jsonb), manager (jsonb) | uuid | Save complete team profile |
| `create_tournament` | category, banner_file, name, entry_fee, prize_money, team_slots, registration_closes_at, details, rules, status | table(id, serial_number) | Create tournament |
| `update_tournament` | id, category, banner_file, name, entry_fee, prize_money, team_slots, registration_closes_at, details, rules, status | integer (serial_number) | Update tournament |
| `join_tournament` | tournament_id, team_snapshot, expected_entry_fee, expected_rules, rules_agreed, terms_agreed | uuid | Register for tournament |
| `cancel_tournament` | id | void | Cancel tournament + refunds |
| `publish_draft_tournament` | id | void | Publish draft tournament |
| `delete_draft_tournament` | id | void | Delete draft tournament |
| `archive_cancelled_tournament` | id | void | Archive cancelled tournament |
| `create_wallet_request_v2` | request_type, amount, payment_method, account_number, transaction_reference, screenshot_path, idempotency_key | uuid | Create deposit/withdrawal request |
| `admin_update_wallet_request` | request_id, decision, admin_note, payout_reference, payout_channel, idempotency_key | jsonb | Review wallet request |
| `admin_adjust_wallet` | email, direction, amount, reason_code, counter_account_code, reference_id, note, idempotency_key | jsonb | Manual wallet adjustment |
| `cancel_wallet_withdrawal` | request_id, idempotency_key | uuid | Cancel pending withdrawal |
| `add_tournament_phase` | tournament_id, phase_type | table(id, phase_type, phase_name, phase_order) | Add tournament phase |
| `create_tournament_group` | tournament_id, phase_id, group_name, capacity, advancing_slots | table(...) | Create phase group |
| `publish_tournament_group_results` | group_id, matches (jsonb) | void | Publish match results |
| `submit_contact_message` | name, email, whatsapp, subject, message | uuid | Submit contact form |
| `admin_overview_metrics` | start, end, include_user_details, include_financial | table(...) | Dashboard metrics (service role only) |
| `get_tournament_registration_summary` | none | table(tournament_id, team_count, team_names) | Registration counts |
| `get_my_tournament_room_access` | tournament_id | table(...) | User's room access details |
| `get_tournament_group_control` | tournament_id | table(...) | Admin group view |
| `get_tournament_group_results` | group_id | jsonb | Match results and standings |
| `get_homepage_featured_tournaments` | none | table(...) | Featured tournaments for homepage |
| `get_active_homepage_slides` | none | table(...) | Active homepage slides |

### 16.2 Server Actions Summary

| Action File | Exported Functions | Auth Required |
|-------------|-------------------|---------------|
| `app/auth/actions.ts` | signInAction, signUpAction | No |
| `app/tournaments/actions.ts` | joinTournamentAction | Yes |
| `app/wallet/actions.ts` | createWalletRequestAction, cancelWalletWithdrawalAction | Yes |
| `app/profile/actions.ts` | saveProfileSectionAction, saveProfileAction | Yes |
| `app/admin/tournaments/new/actions.ts` | saveTournamentAction, manageTournamentAction | Yes (founder/admin/moderator) |
| `app/admin/users/actions.ts` | setUserRoleAction, setUserSuspensionAction, setUserBanAction, updateUserEmailAction, updateUserPasswordAction, updateUserProfileAction | Yes (founder/admin) |
| `app/admin/wallets/actions.ts` | topUpWalletAction, reviewWalletRequestAction, reviewLegacyWithdrawalAction | Yes (founder/admin) |
| `app/admin/control/actions.ts` | publishTournamentGroupResultsAction, publishTournamentMergeResultsAction, createTournamentGroupAction, createTournamentPhaseSetupAction, updateTournamentGroupAction, updateTournamentGrandFinalSetupAction, createTournamentPhaseMergeAction, updateTournamentPhaseMergeAction, setTournamentPhaseAdvancingSlotsAction, addTournamentPhaseAction, deleteTournamentPhaseAction | Yes (founder/admin/moderator) |
| `app/admin/contact-messages/actions.ts` | deleteContactMessageAction | Yes (founder) |
| `app/admin/wallets/analytics/actions.ts` | fetchWalletTransactionPage, runWalletReconciliationAction, scanWalletSecurityAlertsAction, updateWalletAlertSettingsAction, updateWalletSecurityAlertAction | Yes (founder/admin) |
```


## 17. Data Flow and State Management

### 17.1 Data Flow: Page Load (Server Component)

```
Browser Request
    → Next.js Middleware (proxy.ts): auth + access + profile check
    → Server Component (page.tsx):
        → createClient() (Supabase server client with cookies)
        → supabase.from("table").select(...) or supabase.rpc("function", params)
        → Data transformed and passed to components
    → HTML rendered on server
    → Sent to browser
```

### 17.2 Data Flow: Form Submission (Server Action)

```
User submits form
    → Server Action ("use server"):
        → Validate input (client-side validation in action)
        → createClient() or createAdminClient()
        → supabase.rpc("function", params) or direct table operation
        → Database function executes business logic with RLS
        → Return { error?, success? }
    → Next.js revalidatePath() for affected routes
    → Client receives form state, displays error/success
```

### 17.3 State Management

- **No client-state library:** No Redux, Zustand, or Context API for global state
- **Server state:** Fetched per-page from Supabase; no client caching layer
- **Form state:** Next.js `useFormStatus`/`useFormAction` with Server Actions returning `formState`
- **URL state:** SearchParams for pagination (`?page=N`), period selection (`?period=7|30|90`), profile section navigation
- **Optimistic updates:** None — all mutations wait for server response before UI update

### 17.4 Real-Time Features

- **No real-time subscriptions:** No Supabase Realtime channels used
- **Data freshness:** Achieved through `revalidatePath()` after mutations
- **Notifications:** Not implemented (pending owner decision)


## 19. UI/UX Design System and Components

### 19.1 Styling Approach

- **Tailwind CSS 4** with CSS custom properties for theming (`bg-background`, `text-foreground`, etc.)
- **Responsive design:** Mobile-first with `sm:`, `md:`, `lg:`, `xl:` breakpoints
- **Dark theme:** Dark background (`#0a0b0f`) with orange/cyan accent colors
- **Bengali font:** Noto Serif Bengali for headings and accents
- **Geist font:** System UI font for body text

### 19.2 Design Tokens

- **Primary accent:** Orange (`orange-400` to `orange-600`)
- **Secondary accent:** Cyan (`cyan-200` to `cyan-500`)
- **Background:** Dark slate/zinc tones
- **Text:** White/foreground with muted variants for secondary text
- **Status colors:** Green (success), Amber (warning/pending), Rose (error/rejected), Orange (primary)

### 19.3 Key Components

**Public Components:**
- `home-hero.tsx` — Homepage hero with slide carousel
- `tournament-listing.tsx` — Public tournament card grid
- `tournament-details-page.tsx` — Tournament details
- `tournament-join-flow.tsx` — Join flow component
- `auth-form.tsx` — Sign-in/sign-up form with show/hide password
- `profile-form.tsx` — Profile edit form
- `global-ranking.tsx` — Global team ranking (empty state)
- `platform-overview.tsx` — Organization overview section
- `homepage-slide-carousel.tsx` — Auto-advancing slide carousel
- `slider.tsx` — Generic slider component
- `contact-form.tsx` — Contact form
- `footer.tsx`, `header.tsx` — Layout chrome

**Wallet Components:**
- `wallet-page-header.tsx` — Wallet page header
- `wallet-history-page.tsx` — Transaction history
- `wallet-history-lists.tsx` — Request and transaction lists
- `wallet-request-form.tsx` — Deposit/withdrawal form
- `wallet-request-page.tsx` — Request detail page
- `wallet-request-cancel-button.tsx` — Cancel withdrawal button

**Admin Components:**
- `admin-panel-shell.tsx` — Admin layout wrapper
- `admin-workspace-ui.tsx` — Shared admin UI (heading, summary cards, button classes)
- `admin-overview.tsx` — Dashboard metrics and charts
- `admin-tournament-directory.tsx` — Tournament list with metrics
- `admin-tournament-group-control.tsx` — Group management UI
- `admin-tournament-group-results.tsx` — Result entry UI
- `admin-tournament-phase-merge-control.tsx` — League merge control
- `admin-tournament-phase-structure.tsx` — Phase management UI
- `admin-user-directory.tsx` — User list with roles
- `admin-user-controls.tsx` — Role/suspend/ban controls
- `admin-user-profile-editor.tsx` — Profile editing for other users
- `admin-wallet-request-review.tsx` — Wallet request review
- `admin-wallet-top-up-form.tsx` — Manual wallet adjustment
- `admin-wallet-analytics.tsx` — Analytics dashboard
- `admin-featured-tournaments.tsx` — Featured selection
- `admin-homepage-slides.tsx` — Slide management
- `admin-contact-message-delete-button.tsx` — Delete button


## 20. Security Architecture

### 20.1 Defense in Depth

| Layer | Implementation |
|-------|---------------|
| **Transport** | HTTPS (Vercel), secure cookies |
| **Authentication** | Supabase Auth (email/password), session cookies |
| **Authorization** | Middleware route protection + page-level role checks + RLS policies |
| **Data Access** | Row Level Security on all tables; `SECURITY DEFINER` functions for privileged ops |
| **Credentials** | `SUPABASE_SERVICE_ROLE_KEY` server-only, never in `NEXT_PUBLIC_*` |
| **Input Validation** | Server-side validation in all Server Actions + database function validation |
| **File Uploads** | 100 KiB limit, MIME type restrictions, owner-scoped storage paths |
| **Financial** | Double-entry immutable ledger, idempotency keys, advisory locks for concurrent operations |
| **Rate Limiting** | Contact form (3 per 10 min), deposit requests (10 min cooldown) |

### 20.2 Row Level Security Policies

All client-accessible tables have RLS enabled. Policies follow the pattern:

```sql
-- Users can only access their own data
CREATE POLICY "Users can view their own teams"
ON public.teams FOR SELECT
TO authenticated
USING ((select auth.uid()) = owner_id);

-- Admin functions bypass RLS via SECURITY DEFINER
CREATE OR REPLACE FUNCTION private.can_manage_tournaments()
RETURNS boolean LANGUAGE sql SECURITY DEFINER
AS $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid())
      and role in ('founder', 'admin', 'moderator')
  );
$$;
```

### 20.3 Security Concerns and Observations

1. **`private.is_founder()` includes Admin role** — Despite the name, `is_founder()` checks for `role in ('founder', 'admin')`, which may be misleading. Functions using `is_founder()` (e.g., `cancel_tournament`, `archive_cancelled_tournament`) are actually accessible by Admins too.

2. **Supabase Auth ban duration inconsistency** — Suspension uses `ban_duration: '876000h'` (~100 years) to block sign-in, while banning uses `ban_duration: 'none'` (sign-in preserved, platform blocked at application level). This is intentional but may confuse operators.

3. **No password strength policy** — Password validation is minimal (non-empty only). Password recovery is deferred.

4. **Email confirmation** — Sign-up auto-signs in; if email confirmation is enabled in Supabase, the session won't be created and users will see an error. Requires owner to confirm Auth settings.

5. **Service role key exposure risk** — `createAdminClient()` returns `null` if service role key is missing, but admin features silently degrade rather than failing loudly. The admin overview page shows a notice when `SUPABASE_SERVICE_ROLE_KEY` is not configured.

6. **No CSRF token on forms** — Next.js Server Actions handle CSRF protection automatically via the framework.

7. **Image path validation** — Profile image paths are validated against regex patterns (`^{userId}/team/` or `^{userId}/players/`) and verified against storage before saving.

---

## 18. Routing and Navigation

### 18.1 Public and Protected Route Map

The application uses the Next.js App Router. Route directories correspond to URLs, while [proxy.ts](proxy.ts) provides request-level authentication checks before protected pages render.

| Area | Routes | Behavior |
|---|---|---|
| Public marketing/auth | `/`, `/about-us`, `/contact-us`, `/sign-in`, `/sign-up`, `/privacy-policy`, `/terms-and-conditions` | No account or profile requirement unless a page performs its own auth |
| Protected account | `/profile`, `/profile/edit`, `/profile/edit/[formName]` | Auth and account access; profile completion is not required for profile setup |
| Service routes | `/tournaments/[id]`, `/joined-tournaments`, `/wallet` | Auth, active account, and complete team profile |
| Tournament listing | `/tournaments` | Public because the proxy explicitly allows the exact path |
| Admin | `/admin` and `/admin/*` | Auth and Founder/Admin/Moderator layout role |

The proxy's exact-path exception must be distinguished from route protection for `/tournaments/[id]`. It does not globally exempt the `/tournaments` prefix.

### 18.2 Route Data Ownership

- Server Components select and format page data.
- Server Actions mutate data and call `revalidatePath()` after success.
- Components do not maintain a separate global application store.
- URL parameters provide pagination and view selection where implemented.
- Navigation is not evidence of authorization: RLS and SQL role helpers remain the final database boundary.

### 18.3 Redirect Behavior

| Condition | Destination |
|---|---|
| Missing session on a protected route | `/sign-in` |
| Missing Supabase server configuration | `/sign-in` |
| Suspended/banned account | `/account-suspended?status=suspended|banned` |
| Account-access lookup failure | `/account-suspended?status=unavailable` |
| Incomplete team profile on service route | `/profile/edit` |
| Team/player load failure | `/profile?setup=database` |
| Unauthorized Admin role | `/tournaments` |

Redirect helpers in `proxy.ts` preserve the cookies already set during Supabase session refresh.

---

## 21. Third-Party Integrations

### 21.1 Supabase Auth

Supabase Auth owns account creation, password sign-in, session cookies, and token verification. The application uses `@supabase/ssr` server and browser clients.

Relevant files:

- [lib/supabase/server.ts](lib/supabase/server.ts)
- [lib/supabase/browser.ts](lib/supabase/browser.ts)
- [lib/supabase/admin.ts](lib/supabase/admin.ts)
- [app/auth/actions.ts](app/auth/actions.ts)
- [proxy.ts](proxy.ts)

Email confirmation behavior is deployment-dependent. The sign-up action requires an immediate session and will surface a configuration warning if one is absent.

### 21.2 Supabase PostgreSQL

PostgreSQL through Supabase provides application tables, RLS, functions, transactions, advisory locks, and triggers. The application does not expose a separate REST service.

### 21.3 Supabase Storage

The repository defines private `profile-images` and `wallet-receipts` buckets plus a public `homepage-slides` bucket. Image uploads are owner-scoped and verified against approved paths and MIME types.

### 21.4 Local and Deployment Infrastructure

The project is configured for Next.js hosting, with Vercel mentioned as the intended deployment platform. No Upstash Redis integration or external notification provider is present in the current source.

---

## 22. Environment Variables and Configuration

The application reads Supabase configuration through [lib/supabase/config.ts](lib/supabase/config.ts).

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public/build and server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public/build and server | Browser/Auth and RLS-bounded client key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only | Privileged administration operations |
| `NEXT_PUBLIC_APP_URL` | Public | Example application URL |

`getSupabaseConfig()` rejects null values and placeholders beginning with `your_`. The service-role client imports `server-only` and returns null if the privileged key is missing or placeholder.

Never expose `SUPABASE_SERVICE_ROLE_KEY` in a `NEXT_PUBLIC_*` variable or client component. The live Supabase Auth redirect settings, email confirmation policy, storage bucket state, migration state, and deployment secrets must be configured separately.

---

## 23. Development and Installation Guide

### 23.1 Repository Setup

The repository uses pnpm and contains `pnpm-lock.yaml`.

```bash
pnpm install
pnpm dev
```

Create a local environment file from [.env.example](.env.example), replace placeholders with project-specific values, and do not commit secrets.

### 23.2 Supabase Setup

SQL migrations are not automatically proven to be deployed. Apply them in dependency order and reload the PostgREST schema when RPC signatures change. The repository organizes migrations into `core`, `admin`, `wallet`, and `misc`.

Before feature testing:

1. confirm Auth URL and redirect settings;
2. apply profile, role, tournament, wallet, and storage migrations;
3. confirm storage buckets and policies;
4. create or assign test roles through a safe SQL/admin process;
5. verify RLS with anonymous and authenticated test sessions;
6. verify no privileged key reaches browser bundles.

### 23.3 Development Caveats

Server Components and Server Actions require Next.js server execution; direct browser calls to service-role operations are intentionally unsupported. SQL `SECURITY DEFINER` functions can bypass RLS and must be reviewed as privileged APIs.

---

## 24. Build, Testing, and Deployment Guide

Package scripts are:

| Command | Purpose |
|---|---|
| `pnpm dev` | Local Next.js development |
| `pnpm build` | Production build |
| `pnpm start` | Start a built application |
| `pnpm lint` | ESLint |

There is no dedicated test script. Do not claim automated test coverage for the project. Recommended verification before deployment includes:

- `pnpm lint`;
- `pnpm build`;
- manual sign-up/sign-in/profile tests;
- anonymous/public route tests;
- suspended/banned account tests;
- tournament join and duplicate-submission tests;
- deposit/withdrawal lifecycle tests;
- SQL migration and rollback/precondition checks;
- storage MIME/size/path tests;
- role matrix tests;
- reconciliation and journal balance tests.

Deployment consists of deploying the Next.js application and separately applying Supabase migrations and storage configuration. Application success does not prove database migration success.

---

## 25. Existing Technical Limitations

1. Live Supabase state is not inferable from repository files.
2. Password recovery is not implemented.
3. No dedicated automated test suite exists.
4. No notifications or real-time subscriptions are implemented.
5. PWA behavior is planned but absent.
6. Several legal and contact pages are drafts or depend on live content.
7. Some admin analytics and overview behavior uses direct service-role queries and may degrade if the service key is absent.
8. The older and later tournament join implementations coexist; the current action uses the idempotent wrapper.
9. The source contains no formal CSRF implementation beyond Next.js Server Action behavior.
10. Some UI values, such as Win Tournament and Win Rate, are placeholders rather than implemented ranking metrics.
11. Phase behavior for Blast and Scrim is partly separate and must be verified against the final migrations.
12. Section/page metrics can depend on migration availability and live data.

---

## 26. Incomplete Features and Pending Implementations

Confirmed as absent or deferred from repository evidence:

- password recovery;
- notifications;
- PWA/offline support;
- a dedicated automated test suite;
- owner-approved production legal text;
- complete ranking/Win statistics if those UI placeholders remain;
- live deployment evidence and live migration verification.

Confirmed implemented but deployment-dependent:

- Supabase Auth flows;
- profile and storage policies;
- wallet request and financial migrations;
- tournament phase/group migrations;
- admin dashboard and analytics;
- homepage content management.

No owner-approved requirement should be inferred from an absent or placeholder area.

---

## 27. Known Issues and Potential Risks

### 27.1 Migration Drift

SQL migrations redefine some functions and add columns over time. A database that applied an intermediate migration but not the latest consolidation may expose old signatures or missing RPC behavior. The application includes migration missing-function messages, but deployed state must still be checked.

### 27.2 Privileged Function Scope

`SECURITY DEFINER` functions execute outside ordinary caller RLS. Missing internal role checks can create high-impact vulnerabilities. New privileged functions must set a controlled `search_path`, validate auth/role, and revoke broad grants.

### 27.3 Frozen and Reserved Wallet States

Frozen wallet routing and withdrawal reserve behavior depend on coordinated trigger/RPC implementation. Editing only one layer can create inconsistent available/reserved/frozen balances.

### 27.4 Result Replacement

Publishing match results deletes/recreates group or merge match rows. This can invalidate later phase entries or interact with progression. The SQL includes later-phase-result protections, but UI and RPC behavior should be tested together.

### 27.5 Account Suspension

Suspension changes both platform status and Supabase Auth ban state. A failure between the RPC and Auth call can require rollback. The action implements rollback of the database access row, but operational alerts and audit completeness depend on migration/UI support.

### 27.6 Storage Cleanup

Profile image database saves can succeed even if old/new storage cleanup fails. Cleanup errors are logged only, so orphaned objects or stale private objects remain possible.

---

## 28. Technical Debt and Code Quality Observations

1. Several documented and source files are inventories or fallbacks rather than a single canonical API reference.
2. Tournament and wallet migrations contain repeated, replacement-style function definitions across time.
3. The project uses direct table operations and RPCs, which is flexible but requires consistent validation across both layers.
4. Flat `components/` organization can make shared/admin-specific component ownership less obvious.
5. Server Actions repeat authentication and role queries instead of using a shared authorization helper.
6. Some UI placeholder values and older summary statements are not backed by live data or migration constraints.
7. The repository has no dedicated automated test runner or migration test harness.
8. Extensive SQL with migration-specific compatibility logic can be difficult to reconcile to a single final schema document.

These observations are not evidence of a runtime defect unless a concrete behavior has been reproduced.

---

## 29. Future Scalability Considerations

The server-component plus Supabase architecture is suitable for the current scale, but growth may require:

- pagination and indexed queries in every high-volume wallet, tournament, and audit list;
- consolidated authorization helpers and typed RPC contracts;
- migration consolidation or a generated schema reference;
- automated SQL, Server Action, RLS, and end-to-end tests;
- explicit monitoring and alert operations;
- notification and real-time delivery infrastructure if owner requirements expand;
- storage lifecycle cleanup and signed URL caching policies;
- capacity planning for large standings and result payloads;
- deliberate archival and retention policies for financial and tournament history.

No Redis, queue, worker, or notification system should be assumed to exist without implementation in the repository.

---

## 30. Important Technical Decisions and Dependencies

### 30.1 Next.js App Router with Server Actions

The project uses server-first data loading and mutations. This reduces client state but couples UI pages closely to Supabase credentials and server execution.

### 30.2 Supabase as Backend

Verified benefits include one provider for Auth, PostgreSQL, RLS, Storage, and RPC. Trade-offs include SQL-heavy domain logic and migration/deployment coupling.

### 30.3 Team Snapshot at Registration

The join RPC stores the team snapshot in the registration. Advantages include historical accuracy and no dependency on later profile edits. The trade-off is data duplication and the need to define snapshot update semantics.

### 30.4 Idempotency for Wallet and Tournament Operations

The system claims operation keys before mutation and stores resource IDs/results. Advantages include duplicate-submit protection. The trade-off is key lifecycle complexity and the need for consistent actor/operation validation.

### 30.5 Double-Entry Financial Reporting

The journal is added as a reporting/consistency layer around wallet movements. Advantages include reconciliation and auditability. The trade-off is migration complexity and the need to keep journal posting synchronized with wallet mutations.

### 30.6 Server-Rendered UI and Revalidation

Mutations revalidate Next.js paths rather than maintaining real-time client state. This is simple and predictable but not live; Supabase Realtime is not used.

---

## 31. Documentation Maintenance

### 31.1 Current Documentation Snapshot

As of 12/26/2026, repository documentation should reflect:

- Next.js 16.4.5 and React 19.3.0 as the active application framework;
- pnpm and `pnpm-lock.yaml` as the package setup;
- Supabase Auth, PostgreSQL, and Storage as the integrated backend;
- core, wallet, admin, and misc migration directories;
- public account and tournament routes plus the role-protected `/admin` workspace;
- the absence of a dedicated automated test script;
- live database deployment and migration application as separately verified operational concerns.

The primary quick-start information is maintained in [README.md](README.md). This file remains the detailed implementation reference and should be updated after any route, RPC, migration, role, wallet, tournament, or environment configuration change.

This knowledge base should be updated when:

- an SQL migration adds, removes, or replaces a table/function;
- RLS or role behavior changes;
- an RPC signature or return shape changes;
- a route or proxy rule changes;
- a profile, tournament, wallet, or phase field changes;
- a storage bucket or image policy changes;
- environment variables or deployment providers change;
- a deferred feature becomes implemented.

Every update should distinguish repository evidence, live verification, implementation status, and product approval. SQL migrations remain migration deliverables, not proof that the target database was updated.

---

## 32. Verified Implementation Addendum

This section records implementation-level findings that are not covered reliably by an inventory-style description. It is based on the current source tree and migration files listed below. Items not found in the repository are explicitly marked as unverified or absent.

### 32.1 Authentication and Session Implementation

**Relevant files**

| File | Responsibility |
|---|---|
| [app/auth/actions.ts](app/auth/actions.ts) | Email/password sign-in and sign-up Server Actions |
| [app/sign-in/page.tsx](app/sign-in/page.tsx) | Sign-in page and auth form host |
| [app/sign-up/page.tsx](app/sign-up/page.tsx) | Sign-up page and auth form host |
| [components/auth-form.tsx](components/auth-form.tsx) | Client-side form state and presentation |
| [proxy.ts](proxy.ts) | Request interception and protected-route redirects |
| [lib/supabase/server.ts](lib/supabase/server.ts) | Cookie-backed server client |
| [lib/supabase/browser.ts](lib/supabase/browser.ts) | Browser client |
| [lib/supabase/admin.ts](lib/supabase/admin.ts) | Server-only service-role client |

Sign-up validates email syntax and a non-empty password, calls `supabase.auth.signUp`, requires the returned session to exist, revalidates the application layout, and redirects to `/profile/edit`. The implementation therefore assumes Supabase email confirmation is disabled or otherwise configured to return a session immediately. There is no application password recovery flow.

Sign-in validates credentials, calls `supabase.auth.signInWithPassword`, and reads `user_account_access.status`. A suspended account is signed out and receives a user-facing suspension error. A banned account is not treated specially in `signInAction`, but the proxy and database/platform guards block platform access. Account-access database lookup errors sign the user out and are reported generically.

The proxy runs for `/admin`, `/tournaments`, `/joined-tournaments`, `/wallet`, and `/profile`. `/tournaments` is a special case: the exact public listing route bypasses authentication, while nested `/tournaments/:id` routes remain protected by the matcher and profile rules. For protected routes, the proxy verifies `auth.getUser`, account access, and profile completeness for tournaments, joined tournaments, and wallet routes. Missing Supabase configuration redirects directly to sign-in.

Suspended or banned users are redirected to `/account-suspended?status=suspended|banned`. If team or player data cannot be loaded, the proxy redirects to `/profile?setup=database`; if profile data is incomplete, it redirects to `/profile/edit`.

### 32.2 Team Profile Persistence

**Relevant files**

| File | Responsibility |
|---|---|
| [lib/profile.ts](lib/profile.ts) | Profile types and completion predicate |
| [lib/profile-data.ts](lib/profile-data.ts) | Team, player, manager, and signed image URL loading |
| [lib/profile-edit.ts](lib/profile-edit.ts) | Editable-section identifiers |
| [app/profile/actions.ts](app/profile/actions.ts) | Section and complete-profile mutations |
| [components/profile-form.tsx](components/profile-form.tsx) | Profile editor form behavior |
| [supabase/migrations/core/202611180001_core_profile.sql](supabase/migrations/core/202611180001_core_profile.sql) | Core tables and RLS |
| [supabase/migrations/core/202611180002_core_profile_completion.sql](supabase/migrations/core/202611180002_core_profile_completion.sql) | Storage, validation RPC, and image policies |

Profile completeness requires:

- a team record;
- non-empty team name, team tag, logo path, and social link;
- players in slots 1 through 4;
- a non-empty full name, Free Fire UID, in-game name, WhatsApp number, email, image path, and allowed role for each required slot;
- no requirement for a manager;
- no additional requirement for optional slot 5 unless that slot is populated.

The allowed player roles are `Rusher`, `Bomber`, `Supporter`, `Sniper`, and `Rifler`. Slot 1 is presentation-labelled as IGL in the UI, but the database role constraint does not assign any separate IGL role.

The complete save path validates form fields, verifies that every image path belongs to the current user and that the object exists, and calls `save_my_profile`. This is a `SECURITY INVOKER` RPC: it uses `auth.uid()` and is constrained by RLS. The function requires a 4-to-5-player roster, required slots 1 through 4, unique slots, allowed roles, owned image paths, and an optional manager object. It upserts the team, deletes all existing players, and re-inserts the submitted roster; this is one database transaction.

The section editor uses direct table operations rather than the RPC. It can upsert/delete team, player, or manager sections independently. The optional fifth player is removed when the section submits no values. The team and player image objects are deleted when a save replaces or removes them; storage cleanup errors are logged but do not prevent the database save from completing.

### 32.3 Tournament Catalog and Registration

**Relevant files**

| File | Responsibility |
|---|---|
| [lib/tournament-constants.ts](lib/tournament-constants.ts) | Categories, statuses, banner allow-list |
| [lib/tournament-types.ts](lib/tournament-types.ts) | Tournament TypeScript shape |
| [lib/tournament-registration.ts](lib/tournament-registration.ts) | Team snapshot shape |
| [app/tournaments/actions.ts](app/tournaments/actions.ts) | Join-action validation and RPC call |
| [app/admin/tournaments/new/actions.ts](app/admin/tournaments/new/actions.ts) | Tournament create/edit/state actions |
| [supabase/migrations/core/202611180003_core_tournaments.sql](supabase/migrations/core/202611180003_core_tournaments.sql) | Tournament schema and lifecycle RPCs |
| [supabase/migrations/core/202611180004_core_tournament_registration.sql](supabase/migrations/core/202611180004_core_tournament_registration.sql) | Registration and wallet-entry RPCs |
| [supabase/migrations/core/202611180017_core_tournament_serial_assignment.sql](supabase/migrations/core/202611180017_core_tournament_serial_assignment.sql) | Serial assignment behavior |

The tournament catalog supports `Tier-1`, `Tier-2`, `Tier-3`, `Weekly Series`, `Monthly Series`, `Blast`, and `Scrim`. Tournament statuses are `draft`, `open`, `full`, `closed`, `in_progress`, `completed`, and `cancelled`. Drafts have no serial number. Publishing or opening a draft allocates a serial under a category-specific advisory transaction lock.

`create_tournament` permits only `draft` or `open`. `update_tournament` also preserves a current non-draft status rather than allowing arbitrary lifecycle transitions in the form. `publish_draft_tournament` allocates the serial and opens the draft. `cancel_tournament` is restricted to founder/admin-equivalent checks and only open/full/closed tournaments. It changes the tournament to cancelled and refunds every registration with entry fee greater than zero unless a tournament refund transaction already exists.

Registration stores an immutable team snapshot in JSONB. It also stores accepted rules and terms timestamps. The join RPC checks profile completeness, snapshot shape, unique required slots, tournament status, expected entry fee, expected rules, closing time, team slot capacity, duplicate owner/team, and wallet sufficiency. It inserts the registration, deducts entry fee, inserts a `tournament_entry_fee` wallet transaction, and changes status to `full` when the slot count is reached. All operations occur in the same PostgreSQL RPC transaction.

The newer `join_tournament_idempotent` RPC and idempotency key are referenced by the Server Action. This function is supplied or consolidated by the later migration set and is an important verification target for deployed environments.

### 32.4 Phase and Group Architecture

**Relevant files**

| File | Responsibility |
|---|---|
| [app/admin/control/actions.ts](app/admin/control/actions.ts) | Validates and invokes phase, group, merge, and result operations |
| [components/admin-tournament-phase-structure.tsx](components/admin-tournament-phase-structure.tsx) | Phase structure UI |
| [components/admin-tournament-group-control.tsx](components/admin-tournament-group-control.tsx) | Group/room control UI |
| [components/admin-tournament-group-results.tsx](components/admin-tournament-group-results.tsx) | Match-result entry UI |
| [supabase/migrations/admin/202611180012_admin_tournament_phase_structure.sql](supabase/migrations/admin/202611180012_admin_tournament_phase_structure.sql) | Phase schema and ordered setup |
| [supabase/migrations/admin/202611210001_admin_tournament_groups_and_rooms.sql](supabase/migrations/admin/202611210001_admin_tournament_groups_and_rooms.sql) | Group and room setup |
| [supabase/migrations/admin/202611220002_admin_tournament_group_results.sql](supabase/migrations/admin/202611220002_admin_tournament_group_results.sql) | Match and result tables |
| [supabase/migrations/admin/202611220003_admin_phase_group_progression.sql](supabase/migrations/admin/202611220003_admin_phase_group_progression.sql) | Advancement, merges, standings, and phase entries |
| [supabase/migrations/admin/202611240001_admin_group_less_grand_final.sql](supabase/migrations/admin/202611240001_admin_group_less_grand_final.sql) | Group-less Grand Final behavior |

Standard tournaments can contain ordered phases: Qualify, then Knockout, then League, then Grand Final. League and Grand Final are unique per tournament. Blast and Scrim categories are excluded from standard phase setup.

Each standard phase owns groups, except Grand Final, which is stored as phase-level schedule and room credentials with qualified registrations in `tournament_phase_group_entries` and `group_id = null`. A group has capacity and advancing slots. A phase can additionally define `advancing_slots`; group progression uses each group's own advancing slots for normal group/knockout phases and the phase-level advancing slots for League.

Result publishing replaces the existing match rows for a group or merge scope, inserts exactly 12 team results, and requires sequential match numbers. Each result has a position from 1 through 12 and kill totals for four named players. The standings implementation awards 12, 9, 8, 7, 6, 5, 4, 3, 2, 1 points for positions 1 through 10, and 0 for positions 11 and 12. Kill points are the sum of four player kill values.

Tie-breaking is, in order:

1. total points;
2. Booyah count;
3. kill points;
4. placement points from the latest match;
5. team name ascending;
6. registration UUID ascending.

League standings aggregate every merge in the League phase. They use merge order and match number to determine each team's latest match placement for the final tie-break.

Advancement only occurs after all expected groups or League merges have at least one published match. It checks that no later phase already has results, calculates the exact number of qualifiers, verifies next-phase capacity, removes later-phase entries, and inserts the qualifiers into next-phase groups using occupancy-balanced, randomized distribution. A target Grand Final stores qualifiers directly on the final phase and does not create room-group rows.

League merges combine two `tournament_groups` rows and store their matches under `merge_id`. All pair combinations are expected before advancement. Merge results do not move teams between groups until phase advancement runs.

**Blast/Scrim limitation:** These categories do not use the standard phase tables. Their room-group behavior is handled separately by short-tournament room setup functions and manual assignment migrations. The exact deployed behavior must be checked against migration `202611250001`, `202611250002`, and `202611210001`.

### 32.5 Wallet and Financial System

**Relevant files**

| File | Responsibility |
|---|---|
| [app/wallet/actions.ts](app/wallet/actions.ts) | Customer deposit, withdrawal, and cancellation actions |
| [app/admin/wallets/actions.ts](app/admin/wallets/actions.ts) | Top-up, review, and legacy payout actions |
| [app/admin/wallets/analytics/actions.ts](app/admin/wallets/analytics/actions.ts) | Reconciliation and monitoring actions |
| [lib/admin-wallet-analytics.ts](lib/admin-wallet-analytics.ts) | Wallet monitoring and analytics queries |
| [supabase/migrations/wallet/202611180007_wallet_requests.sql](supabase/migrations/wallet/202611180007_wallet_requests.sql) | Legacy wallet requests and base review flow |
| [supabase/migrations/wallet/202611190001_wallet_financial_system.sql](supabase/migrations/wallet/202611190001_wallet_financial_system.sql) | Accounts, journals, buckets, request lifecycle |
| [supabase/migrations/wallet/202611190002_wallet_financial_operations.sql](supabase/migrations/wallet/202611190002_wallet_financial_operations.sql) | Financial RPCs, idempotency, reconciliation, alerts |

The customer-facing wallet has four important concepts:

- `balance`: available spendable funds;
- `reserved_balance`: withdrawal funds held after submission;
- `frozen_balance`: credits or funds held while the wallet is frozen;
- `legacy_unverified_payout_balance`: legacy payout liability.

The current V2 request workflow moves a withdrawal amount from available balance to a reserved state conceptually, while approved/rejected/cancelled/completed transitions update the bucket or insert refund and payout transactions. In frozen-wallet cases, refunds and approved deposits are routed into `frozen_balance`.

Deposit requests contain an account number, bKash/Nagad payment method, transaction reference, screenshot path, and idempotency key. Deposits require a screenshot under `<userId>/wallet/<uuid>.<ext>`, a minimum amount of ৳50, a valid Bangladesh mobile number, and a 10-minute cooldown. The reference and screenshot are uniqueness-checked. A rejected transaction reference cannot be resubmitted through the normal action.

Withdrawal requests require a minimum ৳100 and sufficient available balance. The V2 RPC claims an idempotency key before mutating data. It creates the request, inserts a pending event, and records a withdrawal transaction while reserving/deducting funds. If the same key is reused with the same actor and operation, the RPC returns the existing request ID.

The review workflow is state-based:

```text
deposit: pending -> approved/completed or rejected
withdrawal: pending -> approved -> processing -> completed
withdrawal: pending/approved/processing -> rejected or cancelled
```

Approving a deposit credits available balance or frozen balance. Rejecting or cancelling a withdrawal returns the reserved amount. `processing` and cancellation of processing withdrawals require additional Founder rules in the SQL. Completed withdrawal payouts require payout reference and channel data.

The double-entry ledger uses `wallet_financial_accounts`, `wallet_journal_transactions`, and `wallet_journal_entries`. A journal transaction has an operation source, source ID, optional wallet transaction/request, actor, idempotency key, and status. Journal entries are debit/credit lines with account and optional wallet-user dimensions. Each line may not contain both debit and credit amounts. Supporting migration prechecks confirm that legacy wallet balances reconcile to signed wallet transactions and that completed/unresolved requests have required linked transactions before enabling the journal system.

Manual adjustments are constrained by `wallet_adjustment_rules`. Allowed reason/counter-account combinations include verified deposits, manual tournament refunds, legacy reconciliation adjustments, duplicate-deposit clawbacks, unbilled tournament entries, and fraud/error holds. The Frontend and RPC both validate adjustment reasons and account codes. Certain actions against frozen wallets require Founder approval.

Idempotency exists at both request/transaction and operation-key levels:

- unique `idempotency_key` on wallet requests;
- unique key on wallet transactions;
- `wallet_operation_keys` stores actor, operation, resource ID, and result;
- claims are inserted before mutation and completed with a resource ID afterward.

The SQL also includes request events, admin audit logs, failed attempts, reconciliation runs/items, security alert settings/alerts, refund requests/events, and journal integrity helpers. The RPC migration must be inspected and deployed in its complete dependency order; page behavior alone cannot prove deployed database functions exist.

### 32.6 Admin Permission Matrix

The application uses three protected roles plus the implicit unassigned `user` role:

| Capability | Founder | Admin | Moderator | User |
|---|---:|---:|---:|---:|
| View Admin Panel | Yes | Yes | Yes | No |
| Create/edit/publish standard tournament | Yes | Yes | Draft/Open limits apply | No |
| Change tournament lifecycle beyond draft/open | Yes | Yes | No | No |
| Cancel/archive tournament | Yes | Yes | No | No |
| Manage tournament phases/groups/results | Yes | Yes | Yes | No |
| Review wallet deposits/withdrawals | Yes | Yes | No | No |
| Manual wallet adjustments | Yes | Yes | No | No |
| Founder-only frozen-wallet action | Yes | No | No | No |
| Manage users, roles, suspension, ban | Founder-only in Server Actions | No | No | No |
| View/delete contact messages | Yes | No | No | No |
| Homepage featured/slides | Founder according to RLS/actions | Check actual action/page | Check actual action/page | No |

Page-level authorization is implemented in `app/admin/layout.tsx`, and mutations perform an additional role query or call a SQL RPC that checks private helper functions. RLS helpers add database-level role and account-access checks. The result is redundant enforcement rather than relying on navigation visibility.

The `private.is_founder()` implementation in later migrations is role-name-sensitive in some places but may include Admin in its membership test. Callers must be verified function-by-function. The current user-management Server Actions deliberately restrict role, ban, suspension, and profile administration to `founder`, with founder target roles protected from UI changes.

### 32.7 Exception and Consistency Boundaries

- Missing role row denies an Admin/Moderator operation; it does not implicitly assign `user` to a role.
- Missing or unreadable `user_account_access` is typically converted to a generic sign-in or database/setup error.
- Suspended/banned platform write triggers reject writes on teams, players, managers, tournaments, registrations, wallets, wallet requests, and wallet transactions.
- Supabase RLS prevents direct client ownership violations, while privileged operations use `SECURITY DEFINER` private/public functions.
- Server Actions contain user-facing validation and call database functions, but database constraints remain the final authority.
- Missing RPC migrations produce PostgREST code `PGRST202` or PostgreSQL undefined-function code `42883`; actions specifically translate these into migration/configuration errors.
- Admin features that require `SUPABASE_SERVICE_ROLE_KEY` degrade to a configuration error and should not be treated as RLS failures.
- Wallet and tournament joins use PostgreSQL locks/advisory locks or row locks to reduce concurrent duplicate, balance, serial, and slot races.
- Idempotency is present for tournament joins and wallet operations, but not every legacy mutation can be proven idempotent.
- The project contains no dedicated automated test script; runtime and migration behavior require manual or external verification.

---

## 33. Detailed Execution Flows

### 33.1 Registration to Complete Team Profile

```mermaid
sequenceDiagram
  actor User
  participant UI as Sign-up/Auth UI
  participant Action as auth/profile Server Action
  participant Auth as Supabase Auth
  participant DB as PostgreSQL
  participant Storage as Supabase Storage

  User->>UI: Submit email and password
  UI->>Action: signUpAction
  Action->>Auth: signUp
  Auth-->>Action: session or confirmation-required result
  alt Session exists
    Action->>UI: redirect /profile/edit
  else No session
    Action-->>UI: confirmation/configuration error
  end
  User->>UI: Submit team, players, optional manager
  UI->>Storage: Upload private profile images
  UI->>Action: saveProfileAction
  Action->>Auth: getUser
  Action->>DB: verify account access
  Action->>Storage: list and verify owned objects
  Action->>DB: save_my_profile RPC
  DB->>DB: upsert team, replace roster, upsert/delete manager
  DB-->>Action: team ID or SQL error
  Action->>Storage: remove replaced objects
  Action-->>UI: success, revalidation, or error
```

### 33.2 Tournament Join and Entry Fee

```mermaid
flowchart TD
  A[User opens tournament details] --> B{Exact /tournaments route or nested route?}
  B -->|Exact public listing| C[No join]
  B -->|Nested tournament| D[Proxy verifies auth and profile]
  D --> E{Complete profile and active account?}
  E -->|No| F[Redirect sign-in/account/profile]
  E -->|Yes| G[Join flow validates snapshot, rules, terms and expected fee]
  G --> H[join_tournament_idempotent RPC]
  H --> I[Lock tournament]
  I --> J{Status open, deadline future, slots available, no duplicate?}
  J -->|No| K[SQL exception mapped by Server Action]
  J -->|Yes| L{Entry fee covered by available wallet?}
  L -->|No| K
  L -->|Yes| M[Insert snapshot registration]
  M --> N[Deduct wallet and insert entry-fee transaction]
  N --> O[Set full when final slot is filled]
  O --> P[Revalidate tournament and wallet pages]
```

### 33.3 Deposit Submission and Approval

1. The user completes deposit form fields and uploads a private wallet screenshot.
2. `createWalletRequestAction` validates amount, mobile number, bKash/Nagad, transaction reference, UUID idempotency key, and screenshot path.
3. The Server Action verifies Supabase user and active account status.
4. `create_wallet_request_v2` claims an idempotency key, verifies wallet/account state and deposit uniqueness/cooldown, inserts the pending request, and creates a pending request event.
5. An Admin or Founder opens the wallet review page and submits `approve` or `reject`.
6. `admin_update_wallet_request` locks the request and wallet, validates the state transition, credits available or frozen balance for approval, or leaves balance unchanged for rejection.
7. The RPC creates a deposit wallet transaction and updates request lifecycle timestamps/status.
8. The action revalidates customer wallet and admin wallet routes.

### 33.4 Withdrawal Submission and Completion

1. The user submits a withdrawal amount and payment destination.
2. The action validates minimum amount, amount range, mobile number, and idempotency key.
3. V2 verifies active wallet status and available balance.
4. The RPC creates the withdrawal request and a withdrawal transaction and deducts available balance.
5. Admin approves the request to `approved`, then moves it to `processing`.
6. Founder/Admin may complete it with payout reference/channel, or reject/cancel it while the current status permits.
7. Reject/cancel creates a `withdrawal_refund` transaction and returns funds to available or frozen balance.
8. Completion leaves funds deducted and records the payout status and proof.

### 33.5 Publishing Phase Results and Advancing

1. An Admin/Founder/Moderator chooses a tournament phase and group or league merge.
2. The client action validates tournament/group UUIDs, 1-50 matches, exactly 12 teams, sequential match numbers, unique positions 1-12, and kill counts 0-9999.
3. The RPC verifies the manager role and row scope.
4. Existing match rows are deleted and replaced for the group or merge.
5. Twelve result records are inserted for one match.
6. Standings are recalculated from placement points, player kills, Booyahs, and tie-break values.
7. The advancement helper is triggered after result publication.
8. It verifies every expected group/merge scope has matches and no later phase has results.
9. It calculates qualified teams and verifies next-phase capacity.
10. It deletes existing entries at or after the next phase and distributes qualifiers to the least-filled next group or directly to Grand Final.

### 33.6 Founder Account Suspension

```mermaid
sequenceDiagram
  actor Founder
  participant UI as Admin Users UI
  participant Action as setUserSuspensionAction
  participant DB as Supabase RPC
  participant Auth as Supabase Auth Admin

  Founder->>UI: Suspend target
  UI->>Action: user ID and suspend decision
  Action->>Action: reject target role founder/self/action banned state
  Action->>DB: admin_set_user_account_access(suspend)
  DB-->>Action: status updated
  Action->>Auth: set 876000h ban duration
  alt Auth ban succeeds
    Auth-->>Action: success
  else Auth ban fails
    Action->>DB: rollback previous access row
  end
```

Restore reverses platform status and clears Auth ban with `ban_duration: "none"` in the implementation.

---

## 34. Database and RPC Verification Register

### 34.1 Core Tables

| Table | Primary relationships | Important constraints | Application use |
|---|---|---|---|
| `teams` | `owner_id -> auth.users.id` | unique owner, owner cascade delete | Team identity/profile |
| `players` | `team_id -> teams.id` | slot 1-5, unique team/slot, role allow-list | Required/optional roster |
| `managers` | `team_id -> teams.id` (PK) | cascade delete | Optional team manager |
| `user_roles` | `user_id -> auth.users.id` | role founder/admin/moderator | Role authorization |
| `user_account_access` | `user_id -> auth.users.id` | active/suspended/banned | Platform access block |
| `tournaments` | `created_by -> auth.users.id` | status/category/amount/slot checks | Catalog and lifecycle |
| `tournament_registrations` | tournament/team/owner | unique tournament/team and tournament/owner | Team snapshot and entry |
| `wallets` | `user_id -> auth.users.id` | available/reserved/frozen/legacy nonnegative | Customer and admin wallet |
| `wallet_transactions` | user/request/registration | type and source constraints | Legacy/current wallet movement |
| `wallet_requests` | user/reviewer | lifecycle and deposit-reference constraints | Deposit/withdrawal review |

#### 34.1.1 Core Table Column Notes

**`teams`**

| Column | Type | Default/Constraint | Purpose |
|---|---|---|---|
| `id` | `uuid` | generated UUID, PK | Team identity |
| `owner_id` | `uuid` | non-null, unique, FK to `auth.users.id`, cascade delete | Account owner |
| `team_name` | `text` | nullable | Team display name |
| `team_tag` | `text` | nullable | Team abbreviation/tag |
| `logo_path` | `text` | nullable | Private storage object path |
| `social_link` | `text` | nullable | Team social profile |
| `created_at` / `updated_at` | `timestamptz` | `now()`; updated trigger | Audit timestamps |

**`players`**

`id` is the PK; `team_id` FK-cascades from `teams`; `slot` is smallint 1-5 and is unique with `team_id`; all profile fields are nullable in the base table but required by the profile completion RPC. `role` is constrained to the five allowed Free Fire roles. Player content, email, WhatsApp number, and private image path are stored directly. The table has a team-ID index.

**`managers`**

`team_id` is both PK and FK to `teams.id`. The four profile fields are nullable, and manager timestamps are maintained by the shared update trigger.

**`tournaments`**

The table stores category, generated serial, static banner filename, name, entry/prize numeric amounts, team capacity, deadline, details/rules, lifecycle status, archive timestamp, creator, and timestamps. `serial_number` is positive and unique with active category; drafts can have null serial. Category/status/amount/slot checks are SQL constraints. RLS permits authenticated published rows and anon non-draft/non-cancelled rows.

**`tournament_registrations`**

The table stores tournament, team, owner, JSONB snapshot, entry fee, rule/terms acceptance timestamps, status, created timestamp, and optional idempotency key in later migrations. Tournament/team and tournament/owner unique constraints prevent duplicate registration. The registration ID also links entry fee/refund transactions.

**`wallets`**

The base table stores user ID, available balance, timestamps, and later status/reserved/frozen/legacy payout buckets. Balance and bucket constraints are nonnegative. Wallet status is active/frozen/closed. A trigger routes increases in a frozen wallet away from available balance and blocks ordinary frozen-wallet debits.

**`wallet_requests`**

The table stores the request owner, snapshot email, request type, amount, payment method, account number, transaction reference, receipt path, lifecycle status, administrative note/reviewer/timestamps, payout details, and later idempotency/processing/legacy fields. Deposit reference and screenshot uniqueness checks prevent reuse where migrations are applied.

**`wallet_transactions`**

The table stores one wallet movement, amount, resulting available balance, optional registration/request links, actor, description, timestamp, later idempotency/key/reason/reference/related-transaction fields. Transaction type constraints determine whether a registration or wallet request link is required.

### 34.2 Phase Tables

| Table | Purpose |
|---|---|
| `tournament_phases` | Ordered Qualify/Knockout/League/Grand Final records |
| `tournament_groups` | Standard and short-tournament room groups |
| `tournament_phase_group_entries` | Registration membership in a phase and optional group |
| `tournament_phase_merges` | League pair merge scope, schedule and room credentials |
| `tournament_group_matches` | Match number and scope (group or merge) |
| `tournament_group_match_results` | 12 team positions and four player kill counts |

### 34.3 Financial Tables

| Table | Purpose |
|---|---|
| `wallet_financial_accounts` | Chart of accounts and normal balance |
| `wallet_journal_transactions` | Balanced journal operation header |
| `wallet_journal_entries` | Debit/credit journal lines |
| `wallet_adjustment_rules` | Allowed reason/account/direction/role rules |
| `wallet_operation_keys` | Idempotency claims/results |
| `wallet_request_events` | Request status event history |
| `wallet_admin_audit_log` | Admin wallet action audit |
| `wallet_reconciliation_runs/items` | Reconciliation execution and mismatch records |
| `wallet_security_alerts/settings` | Alert rules and observed alerts |
| `wallet_failed_attempts` | Failed operations for monitoring |
| `wallet_refund_requests/events` | Refund workflow and immutable events |

### 34.4 Important RPCs

| RPC | Security/return | Main caller |
|---|---|---|
| `save_my_profile` | `SECURITY INVOKER`, UUID | Profile save action |
| `create_tournament`, `update_tournament`, `publish_draft_tournament` | `SECURITY DEFINER`, admin/moderator | Admin tournament actions |
| `cancel_tournament`, `archive_cancelled_tournament` | `SECURITY DEFINER`, admin/founder | Admin tournament action |
| `join_tournament` | `SECURITY DEFINER`, registration UUID | Legacy join path |
| `join_tournament_idempotent` | `SECURITY DEFINER`, registration UUID, deployed via later migrations | Current tournament join action |
| `create_wallet_request_v2` | `SECURITY DEFINER`, request UUID | Wallet request action |
| `admin_update_wallet_request` | `SECURITY DEFINER`, JSONB | Admin wallet review |
| `admin_adjust_wallet` | `SECURITY DEFINER`, wallet balance or JSONB depending migration | Admin manual adjustment |
| `add_tournament_phase`, `delete_tournament_phase` | `SECURITY DEFINER`, void/table | Phase setup actions |
| `create_tournament_group`, `update_tournament_group` | `SECURITY DEFINER` | Group control actions |
| `publish_tournament_group_results` | `SECURITY DEFINER`, void | Group result action |
| `publish_tournament_merge_results` | `SECURITY DEFINER`, void | League merge result action |
| `set_tournament_phase_advancing_slots` | `SECURITY DEFINER` | Phase advancement configuration |
| `get_tournament_group_control`, `get_tournament_phase_standings` | `SECURITY DEFINER`, result sets | Admin control pages |
| `get_my_tournament_room_access` | `SECURITY DEFINER`, room data | Participant room-access UI |

Exact migration signatures must be checked before editing. In particular, `join_tournament_idempotent`, `admin_adjust_wallet`, and later reconciliation/refund RPC names exist across later migration additions and may differ from older filenames or documentation summaries. A missing RPC should be reported as missing rather than assumed to be part of the deployed database.

### 34.5 Verified Entity Relationships

```mermaid
erDiagram
  AUTH_USERS ||--o| TEAMS : owns
  AUTH_USERS ||--o| USER_ROLES : has
  AUTH_USERS ||--o| USER_ACCOUNT_ACCESS : has
  AUTH_USERS ||--o| WALLETS : owns
  TEAMS ||--o{ PLAYERS : contains
  TEAMS ||--o| MANAGERS : may_have
  AUTH_USERS ||--o{ TOURNAMENT_REGISTRATIONS : creates
  TEAMS ||--o{ TOURNAMENT_REGISTRATIONS : registers
  TOURNAMENTS ||--o{ TOURNAMENT_REGISTRATIONS : receives
  TOURNAMENTS ||--o{ TOURNAMENT_PHASES : contains
  TOURNAMENT_PHASES ||--o{ TOURNAMENT_GROUPS : contains
  TOURNAMENT_REGISTRATIONS o{--o| TOURNAMENT_GROUPS : legacy_assignment
  TOURNAMENT_PHASES ||--o{ TOURNAMENT_PHASE_GROUP_ENTRIES : contains
  TOURNAMENT_PHASE_GROUP_ENTRIES }o--|| TOURNAMENT_REGISTRATIONS : references
  TOURNAMENT_PHASE_GROUP_ENTRIES }o--o| TOURNAMENT_GROUPS : may_reference
  TOURNAMENT_PHASES ||--o{ TOURNAMENT_PHASE_MERGES : contains
  TOURNAMENT_PHASE_MERGES ||--o{ TOURNAMENT_GROUP_MATCHES : scopes
  TOURNAMENT_GROUPS ||--o{ TOURNAMENT_GROUP_MATCHES : scopes
  TOURNAMENT_GROUP_MATCHES ||--o{ TOURNAMENT_GROUP_MATCH_RESULTS : has
  AUTH_USERS ||--o{ WALLET_REQUESTS : submits
  WALLET_REQUESTS ||--o{ WALLET_TRANSACTIONS : produces
  AUTH_USERS ||--o{ WALLET_TRANSACTIONS : owns
  WALLET_TRANSACTIONS o|--o| WALLET_JOURNAL_TRANSACTIONS : may_source
  WALLET_JOURNAL_TRANSACTIONS ||--|{ WALLET_JOURNAL_ENTRIES : contains
  WALLET_FINANCIAL_ACCOUNTS ||--o{ WALLET_JOURNAL_ENTRIES : categorizes
```

`AUTH_USERS` is an external Supabase Auth table. Its foreign-key relationships are visible in migrations, but Supabase Auth internals themselves are not application-source-owned.

### 34.6 Verification Status

Verified from repository source:

- Next.js route structure and Server Actions;
- SQL tables/functions/policies found in migrations;
- source-level call chains;
- frontend validation rules and revalidation paths;
- account, role, and phase constraints visible in SQL.

Not verified from repository source alone:

- the currently deployed Supabase schema;
- which migrations have been applied;
- live RLS behavior;
- live Auth email-confirmation settings;
- live environment variables and service-role availability;
- live serial counter state;
- live migration fixture compatibility.

Do not describe the deployed database as fully verified unless these items are tested directly against a safe environment.

---

## 35. Architecture Dependency and Impact Map

```mermaid
flowchart LR
  UI[React Pages and Components] --> SA[Server Actions]
  UI --> SC[Server Components]
  SA --> SU[Supabase Server Client]
  SC --> SU
  SU --> AUTH[Supabase Auth]
  SU --> DB[PostgreSQL]
  SU --> STORAGE[Supabase Storage]
  DB --> RLS[RLS Policies]
  DB --> RPC[SECURITY DEFINER/INVOKER RPCs]
  RPC --> PROFILE[Profiles]
  RPC --> TOURN[Tournament Tables]
  RPC --> WALLET[Wallet and Journal Tables]
  RPC --> PHASE[Phase/Group Tables]
  PROFILE --> TOURN
  WALLET --> TOURN
  TOURN --> PHASE
```

### 35.1 Cross-module Dependencies

| Change | Direct impact | Secondary impact |
|---|---|---|
| Team profile fields | `teams`, `players`, `managers`, `save_my_profile`, profile actions/forms | Tournament snapshot, join validation, admin views, room/team data |
| Player slot/role rules | `lib/profile.ts`, profile section validation, SQL player constraint/RPC | Tournament registration, snapshot validation, UI lineup |
| Tournament status/lifecycle | Catalog SQL, Server Actions, proxy, public/admin components | Registration, cancellation refund, phase setup |
| Entry fee or category | Tournament form/RPC, registration join/RPC | Wallet debit, serial assignment, Blast/Scrim behavior |
| Wallet balance/buckets | Wallet SQL triggers/RPC, wallet UI | Tournament join, withdrawal reserve, frozen account behavior |
| Journal or account codes | Migration 001/002, adjustment rules, reconciliation | Manual adjustments, audit, balance reconciliation |
| Phase order or type | Phase/RPC migrations, control actions/UI | Advancement, standings, next-phase capacity |
| Group capacity/advancing slots | Group SQL, progression helper | Team distribution, qualifier count, Grand Final |
| Match/result shape | Result actions/component/RPC, standings SQL | Tie-breaking and advancement |
| Grand Final setup | Final migration and group-less entry logic | Room access, advancement from previous phase |
| Admin role checks | Layout, actions, private SQL helpers | Every admin mutation and RLS decision |

Changing team profile structure requires tracing migrations, `isProfileComplete`, profile save/section actions, storage paths, tournament snapshot validation, tournament join profile checks, and any admin views that select profile fields. It should not be treated as a purely visual form change.

Changing wallet behavior requires tracing amount validation in both client action and SQL, wallet table constraints/triggers, wallet transaction types, journal posting, idempotency claims, refund logic, RLS, and revalidation paths.

Changing tournament phase logic requires tracing the frontend match/group validation, RPC role checks, migration table shape, standings helper, advancement helper, and room-access function. Adding a phase type must also update the database checks and ordered-type comparisons.

---

## 36. Developer Navigation and Change Guide

### 36.1 Add a Public or Protected User Page

1. Add `app/<route>/page.tsx`.
2. Decide authentication in `proxy.ts`; nested tournament routes and existing user routes are already matcher-covered.
3. Add profile-completeness requirements to the proxy only for routes that require it.
4. Use `createClient()` from [lib/supabase/server.ts](lib/supabase/server.ts) for server-side data.
5. Use `revalidatePath` or `redirect` in Server Actions after mutations.
6. Recheck RLS so direct Supabase queries do not exceed the caller's allowed read scope.

### 36.2 Add an Admin Page

1. Add a route under [app/admin](app/admin).
2. Confirm `app/admin/layout.tsx` role requirements are appropriate for the whole workspace.
3. Add route-specific role checks in Server Components or actions where necessary.
4. Use a Server Action for mutations and call an RPC or a database operation with SQL-side authorization.
5. Add revalidation for affected admin and user routes.
6. Add RLS policies or private helper checks for direct table access.

### 36.3 Add a Server Action

1. Put the action in the closest existing `app/**/actions.ts` file.
2. Mark the file `"use server"`.
3. Validate primitives and UUIDs in TypeScript before invoking Supabase.
4. Verify `auth.getUser`, account access, and role as required.
5. Invoke an RPC for multi-table business logic or direct table methods for simple owned records.
6. Map missing RPC codes and SQL constraint errors to user-safe messages.
7. Revalidate every route whose server state is changed.

### 36.4 Add a Database Table or RPC

1. Add a chronologically ordered migration under the relevant `core`, `admin`, `wallet`, or `misc` directory.
2. Declare primary/foreign/unique/check constraints and indexes explicitly.
3. Enable RLS and define policies for `anon` and `authenticated` where needed.
4. Add `REVOKE`/`GRANT` statements for table and RPC privileges.
5. Use `SECURITY DEFINER` only for operations that need a deliberate privilege boundary; set `search_path = ''` and qualify SQL objects.
6. Add trigger helpers in private schema where appropriate.
7. Update PostgREST schema knowledge and redeploy before testing.
8. Update this knowledge base with exact migration and function signatures.

### 36.5 Modify Tournament Rules

Start with [app/admin/tournaments/new/actions.ts](app/admin/tournaments/new/actions.ts), [lib/tournament-constants.ts](lib/tournament-constants.ts), and the tournament SQL migrations. Then inspect `join_tournament_idempotent`, registration constraints, wallet entry fee logic, and public tournament components. If changing serial/category rules, inspect category counters and publishing/update RPCs.

### 36.6 Modify Phase or Group Rules

Start with [app/admin/control/actions.ts](app/admin/control/actions.ts) and the `20261122*`/`20261124*` migrations. Update:

- match and result validation;
- table constraints;
- standings and tie-break helpers;
- merge requirements;
- advancement helper;
- next-phase capacity;
- Grand Final branch;
- room-access RPC/component;
- this document.

### 36.7 Modify Wallet Behavior

Start with [app/wallet/actions.ts](app/wallet/actions.ts), [app/admin/wallets/actions.ts](app/admin/wallets/actions.ts), and both wallet migration versions. Update the form validation, RPC validation, `wallets` bucket constraints/triggers, `wallet_requests` lifecycle, `wallet_transactions` type constraints, journal posting, idempotency operation, and revalidation paths together.
