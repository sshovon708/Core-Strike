# Core Strike Esports Org.

Core Strike is a Next.js and Supabase platform for a Garena Free Fire esports organization. It includes public organization pages, team profiles, tournament registration and control, wallet operations, contact management, and a role-protected administration workspace.

## Documentation

- [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md) - comprehensive architecture and implementation reference
- [.env.example](.env.example) - environment variable template
- [AGENTS.md](AGENTS.md) - repository-specific Next.js agent instructions

## Technology

- Next.js 16 App Router
- React 19
- TypeScript 5
- Tailwind CSS 4
- Supabase Auth, PostgreSQL, and Storage
- pnpm
- ESLint 9

## Local Setup

Requirements:

- Node.js 20 or newer
- pnpm
- A Supabase project

Install dependencies:

```bash
pnpm install
```

Create `.env.local` from [.env.example](.env.example):

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-publishable-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Never commit `.env.local` or expose `SUPABASE_SERVICE_ROLE_KEY` to browser code.

Start the development server:

```bash
pnpm dev
```

Open `http://localhost:3000`.

## Supabase Setup

The SQL migrations are organized by area:

- `supabase/migrations/core/` - profiles, tournaments, registrations
- `supabase/migrations/wallet/` - wallet and double-entry financial operations
- `supabase/migrations/admin/` - roles, phases, groups, analytics, and administration
- `supabase/migrations/misc/` - contact messages and homepage content

Migrations are not automatically applied. Apply them in chronological and dependency order to your Supabase project before testing dependent features. Repository migration files are source control records, not proof that a deployed database has been updated.

## Main Features

### Public and account areas

- Organization overview, About, contact, privacy, and terms pages
- Sign-up and sign-in flows
- Team profile and roster management
- Public tournament listings and tournament details
- Joined tournament view with match and room information
- Wallet balance, activity, deposits, and withdrawals

### Administration

- Dashboard and analytics
- Tournament creation, editing, publishing, archive, and control
- Phase and group management
- Registration and room management
- User and account-access management
- Wallet request review and manual top-up
- Homepage slides and featured tournament content
- Founder-only contact-message management

## Tournament Routes

Public tournament routes:

- `/tournaments`
- `/tournaments/[id]`
- `/tournaments/[id]/join-flow`
- `/joined-tournaments`
- `/joined-tournaments/[id]`

Admin tournament routes:

- `/admin/tournament-lists`
- `/admin/tournament-lists/control/[id]`
- `/admin/tournament-lists/control/[id]/results/[kind]/[resultId]`
- `/admin/tournaments/new`
- `/admin/tournaments/[id]/edit`
- `/admin/tournaments/archive`

Standard tournaments retain the required Final phase. Qualify phases can contain groups whose registered teams are assigned manually. Scrim and Blast use the tournament-room controls in the admin control workspace.

## Package Commands

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Run the Next.js development server |
| `pnpm build` | Create a production build |
| `pnpm start` | Start a production build |
| `pnpm lint` | Run ESLint |

There is currently no dedicated automated test script. Run lint and build checks, then complete focused manual checks for auth, RLS, tournament operations, wallet lifecycle, and migrations.

## Project Structure

```text
app/             Next.js routes, layouts, and server actions
components/      Shared and feature-specific React components
lib/             Supabase clients and domain helpers
public/          Static images and downloadable assets
Fonts/           Local Noto Serif Bengali font files
supabase/        SQL migrations and maintenance scripts
proxy.ts         Authentication and route protection
```
