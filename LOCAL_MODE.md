# Local Mode (no login)

The app now runs entirely on-device. There is no login screen, no Supabase
connection, and no internet requirement.

## What changed

| Area | Before | Now |
|---|---|---|
| Login | Email + password via Supabase Auth | Removed. App always runs as the owner on **Main Branch** |
| Data | PostgreSQL on Supabase | On-device database (`src/lib/localDb.ts`) |
| Network | Required | Not required |
| Roles | Owner / Staff / Accountant | Owner only |

`src/lib/supabase.ts` now points at the local client, so every page and helper
(`src/lib/database.ts`, `Dashboard`, `Reports`) keeps working unchanged.

## Where data is stored

- **Desktop (Windows):** Chromium `localStorage` for the app's origin
  `http://127.0.0.1:47821`, kept under
  `%APPDATA%\HardwareShop\Local Storage\leveldb`.
  The port is fixed on purpose — `localStorage` is scoped per origin, and a
  random port would make the data look like it resets on every launch.
- **Android:** WebView `localStorage` for `https://localhost`, inside the app's
  private data directory.

Only one instance of the desktop app can run at a time, so two copies never
fight over the same data.

## Seeded demo data

On first launch the database is filled with:

- 2 locations: Main Branch, Branch B
- 5 categories and 12 hardware products with stock at both locations
- 2 suppliers, 2 customers (Walk-in + Ramesh Kumar)

Edit or delete any of it from inside the app.

## Behaviour notes

- Selling more than available stock is allowed; stock goes negative.
- Buying stock (purchases) increases stock automatically.
- Stock transfers move quantities between locations when completed.
- Voiding an invoice restores stock and reverses credit balances.

## Limitations / next steps

- Data lives on one device. There is no sync between desktop and phone yet.
- Clearing app data / reinstalling wipes the database.
- Storage limit is roughly 5–10 MB of JSON — around 15,000 invoices.
- To go back to a shared server later, create a new Supabase project, run
  `supabase/migrations/001_initial_schema.sql`, restore the login screen, and
  point `src/lib/supabase.ts` back at the real client. A JSON export/import
  screen would make this migration painless and is the recommended next step
  (also useful as a backup).
