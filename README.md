# BootBuddy OS

The business operating system for BootBuddy / Buddy Brands: numbers, work, calendar, briefs, stock and agents in one place, built on one shared database.

The design lives in the blueprint and build-order docs (ask Tom for access). This repository follows them release by release. This is **R0, foundations**: sign-in, the shared core tables, tests and deployment.

## Stack

| Part | Choice |
|---|---|
| App | Next.js 16 (App Router) and React, in TypeScript |
| Database | PostgreSQL 16 on Cloud SQL, accessed with Drizzle ORM |
| Sign-in | Google, via Auth.js. Who may sign in is decided by the `users` table |
| Hosting | Cloud Run in `europe-west2` (London), Google Cloud project `bootbuddy-os` |
| Secrets | Secret Manager. Nothing secret is ever committed |
| Tests | Vitest, against an in-memory Postgres (PGlite), so no database is needed to run them |

Why each choice was made: [docs/decisions.md](docs/decisions.md).

## Layout

```
src/
  app/          Screens and API routes (Next.js App Router)
  auth.ts       Google sign-in configuration
  db/           Schema (the shared core) and the database connection
  lib/          Helpers for pages, e.g. requireUser()
  server/       Business logic. Takes a database as an argument so it can be tested
drizzle/        SQL migrations, generated from src/db/schema.ts. Never edit by hand
scripts/        migrate.mjs, run on deploy
tests/          Vitest tests
docs/           Deploy guide and decision record
```

## Working on it

You need Node 22 and, to run the app itself, a Postgres database.

```bash
npm ci
npm test               # all tests, no database needed
npm run lint
npm run typecheck

# To run the app locally (Docker example)
docker run -d --name bbos-db -e POSTGRES_PASSWORD=dev -p 5432:5432 postgres:16
cp .env.example .env.local     # then fill in the Google client for local sign-in
export DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres
npm run db:migrate
npm run dev
```

### Changing the database

1. Edit `src/db/schema.ts`.
2. Run `npm run db:generate` and commit the new file in `drizzle/`.
3. CI fails if the schema and the migrations disagree.

### Rules of the codebase

- Every change to a target, cost, approval, decision or person writes an audit row in the same transaction (`src/server/audit.ts`).
- Pages call `requireUser()`, which re-checks the database on every request, so removing someone takes effect immediately.
- Business logic lives in `src/server` and takes `db` as a parameter, so it can be tested without a server.

## Deploying

See [docs/deploy.md](docs/deploy.md).
