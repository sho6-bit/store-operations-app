# Toko Noni Store Operations

A browser-based operations app for a furniture business. It supports day-to-day sales, purchasing, inventory, cash, loan, customer, supplier, and reporting workflows. The application can also be packaged as an Android app with Capacitor.

## Features

- Supabase email/password sign-in and password recovery
- Sales and purchase transactions, including down payments and settlement tracking
- Inventory, customer, supplier, cash/bank, and loan management
- Business-unit filtering and dashboard summaries
- JSON backup import/export and PDF report export
- Responsive web UI and Android sharing support for generated PDFs

## Technology stack

- React 19 and Vite 8
- Supabase JavaScript client for authentication and cloud data sync
- Capacitor 8 for Android
- jsPDF and jsPDF-AutoTable for reports
- ESLint for static checks

## Architecture

This is a client-side single-page application. `src/App.jsx` owns authentication and renders `AppLayout` for an authenticated user. `AppLayout` coordinates page state and business actions. Data is first persisted in browser local storage, then synchronized to the authenticated user's `store_app_data` record in Supabase. No standalone backend service, server routes, schema migration, or seed data is included in this repository.

The main source folders are:

```text
src/
  components/   Shared UI, layout, and transaction forms
  pages/        Feature screens
  services/     Local persistence and settings providers
  lib/          External-client setup
  utils/        Shared formatting helpers
android/        Capacitor Android project
```

## Getting started

Prerequisites: Node.js compatible with Vite 8, npm, and (for Android development) Android Studio with a configured Android SDK.

```powershell
npm install
Copy-Item .env.example .env.local
```

Set the two values in `.env.local` using your Supabase project's **URL** and **publishable/anon client key**. Never use a Supabase service-role key in a `VITE_` variable: Vite deliberately includes those values in the browser bundle.

```bash
npm run dev
npm run lint
npm run build
```

Use `npm run preview` to serve the built web bundle locally. Capacitor's Android project is in `android/`; after a production web build, use the Capacitor CLI workflow appropriate to your Android environment to synchronize and open it.

## Supabase setup

The app expects Supabase Auth with email/password enabled and a `store_app_data` table containing, at minimum, `user_id`, `app_data`, and `updated_at`. The application reads and upserts by the authenticated user ID.

Before deployment, configure Row Level Security (RLS) so authenticated users can only select, insert, and update rows where `user_id = auth.uid()`. Validate this policy from a non-owner account. The repository intentionally does not include a schema or migration because none was present during the audit; add version-controlled migrations before treating the database design as production-ready.

## Security notes

- `.env`, `.env.*`, local certificates, keystores, local databases, build output, and dependencies are ignored by Git. `.env.example` is intentionally tracked and contains placeholders only.
- The Supabase client key is public by design; security depends on correctly configured RLS and never exposing service-role credentials.
- Business records may exist in browser local storage and in the configured Supabase project. Do not publish exports, backups, screenshots, or production database data with this repository.
- If a credential was ever committed, rotate it before publishing. Git ignore rules cannot remove existing Git history.

## Testing and deployment preparation

Run linting and a production build before each release. There is currently no automated test suite. Manually test sign-in, password reset, CRUD flows, inventory adjustments, transaction settlement, report export, backup restore, and cross-user data isolation in a non-production Supabase project.

For a public portfolio, use a dedicated demo Supabase project with anonymized data and restrictive RLS policies. Do not connect the public build to production business data.
