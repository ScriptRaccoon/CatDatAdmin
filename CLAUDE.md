# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Admin backend for [CatDat](https://github.com/ScriptRaccoon/CatDat), split out of the main repo in CatDat PR #278. It serves two things from one SvelteKit app (Svelte 5, runes mode forced for project files, deployed to Netlify):

1. A public JSON API under `src/routes/api/` called cross-origin by the CatDat site.
2. A password-protected admin UI (`/`, `/submissions`, `/visits`, `/user_actions`, `/login`).

## Commands

Package manager is pnpm.

- `pnpm dev`: dev server
- `pnpm build` / `pnpm preview`
- `pnpm check`: svelte-check type checking
- `pnpm e2e`: Playwright tests in `e2e/` (first time: `pnpm exec playwright install chromium`)
- `pnpm lint` / `pnpm format`: Prettier (tabs, single quotes, no semicolons, width 90)
- `git push` runs `pnpm lint`, `pnpm check` and `pnpm e2e` first (`.githooks/pre-push`), so Redis must be running
- `pnpm db:setup`: create tables (`database/setup.ts`, idempotent `CREATE TABLE IF NOT EXISTS`)
- `pnpm db:shell`: sqlite3 shell on the local `database/admin.db`

Copy `.env.example` to `.env`. Local dev needs a running Redis at `REDIS_URL`. The login and submissions routes import the Redis client, which throws at import time if the URL is missing.

## Architecture

**Database**: libSQL/Turso via `@libsql/client` (local file DB in dev). Always go through `query_app` / `batch_app` in `src/lib/server/db.ts`, passing a `sql-template-tag` template (`` sql`... ${value}` ``) so values are parameterized. These helpers return `{ rows, err }` / `{ results, err }` and never throw, so callers must check `err`. `batch_app<[A, B, ...]>` types each query's rows positionally. Tables: `visits`, `submissions`, `user_actions`.

**Public API routes** (`api/track`, `api/user_action`, `api/submissions`) share one pattern. Each one:

- computes CORS headers with `get_cors_headers` (`src/lib/server/utils.ts`), which allows `CATDAT_URL`, `catdat.netlify.app` and Netlify deploy previews (`*--catdat.netlify.app`), and attaches them to every response, errors included
- exports an `OPTIONS` handler for preflight
- requires `Content-Type: application/json` and validates the body by hand
- rejects crawlers via `is_bot` (track and user_action)
- rate-limits by IP in Redis (submissions)

`get_geo_data` reads Netlify's `x-nf-geo` header, so country is `null` locally.

**Admin auth**: `src/lib/server/sessions.ts` keeps sessions in memory. Login (`routes/login`) checks `ADMIN_PAGE_PASSWORD` and rate-limits failed attempts in Redis. There is no hooks file: every protected `+page.server.ts` load/action must itself call `has_session(event)` and `redirect(307, '/login')`. Protected pages set `export const prerender = false`.

**Submission flow**: CatDat POSTs to `/api/submissions`. The handler stores the row and emails `APPROVAL_EMAIL` a link to `/submissions`. Emails are only sent when `ENABLE_EMAILS=true`; otherwise they are logged to the console. The admin approves on `/submissions`, which sets `approved_at` and opens an issue on `ScriptRaccoon/CatDat` through a GitHub App (`create_issue` in `src/lib/server/github.ts`; app/installation IDs are hardcoded there, the key comes from `GITHUB_PRIVATE_KEY`). Issues are only created when `ENABLE_ISSUES=true`; otherwise they are logged to the console. If issue creation fails, the approval is rolled back.

**Uptime monitor**: the Netlify scheduled function `netlify/functions/monitor.ts` runs hourly. It only POSTs to `/api/monitor` with `Authorization: Bearer $MONITOR_SECRET`. The endpoint calls `run_monitor` (`src/lib/server/monitor.ts`), which pings the hardcoded `MONITORED_PAGES` on catdat.app. The Redis key `monitor:state` maps each failing path to `down` or `suspect`. HTTP and connection errors count as `down` right away; a timeout is only `suspect` until the page fails again in the next run. `MONITOR_EMAIL` is emailed only when pages go down or recover. The state is saved before the email is sent and restored if sending fails.

**E2E tests**: Playwright starts its own dev server on port 5199 in Vite mode `test`, configured by the committed `.env.test` (own SQLite file, Redis database 15, no emails, no GitHub issues). Redis must be running. New env vars must also be added to `.env.test`, otherwise the value from `.env` is used.

**Env vars** are declared in `src/env.ts` (all `static`) and read via `$app/env/private`, so every variable must exist at build time (see `.env.example`).

## Conventions

- snake_case for functions, variables and route folders.
- Server-only code lives in `src/lib/server/`.
