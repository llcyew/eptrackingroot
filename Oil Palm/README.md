# Palm Inventory System

A production-ready modular inventory tracking system for agricultural inputs, designed for Netlify deployment with a Supabase/Postgres database.

## Features
- **Multi-user access**: Admin and Staff roles.
- **Modular architecture**: Toggles for Inventory, Stock, Analytics, etc.
- **Image Support**: Local image support for development and legacy records.
- **Audit Logs**: Full security trail of all actions.

## Tech Stack
- **Frontend**: React (Vite), TailwindCSS, Zustand, Chart.js.
- **Backend**: Node.js (Express locally, Netlify Function in production), Supabase/Postgres via `pg`, Multer, JWT.
- **Rollback fallback**: local SQLite support is still present for restore-point recovery.

## Setup Instructions

### 1. Prerequisites
- Node.js (v18+)
- npm

### 2. Backend Setup
```bash
cd backend
npm install
npm start
```

The backend runs in Supabase/Postgres mode when `DB_PROVIDER=postgres` and `DATABASE_URL` are set in `backend/.env`.
Use `backend/.env.example` as the template. Do not run `npm run seed` against the migrated Supabase database.

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
*Access the system at `http://localhost:5173`.*

For local HTTPS testing:

```bash
npm run dev:https
```

*Access the HTTPS dev server at `https://127.0.0.1:5175`.*

## Deployment
1. **Host**: Netlify serves the Vite frontend and Express API together.
2. **Database**: Supabase/Postgres remains the database.
3. **Netlify environment variables**:

```text
DB_PROVIDER=postgres
DATABASE_URL=postgresql://...
JWT_SECRET=...
ALLOWED_ORIGINS=https://YOUR-NETLIFY-SITE.netlify.app
```

The frontend calls `/api/...` on the same Netlify domain; `VITE_API_BASE_URL` is not required for Netlify.

## Database Safety During Updates
- Supabase migration restore files are preserved under `migration/restore-points/`.
- Startup now defaults to strict DB safety mode: existing databases are not auto-migrated or auto-seeded.
- `start-all.sh` will refuse to create a new database automatically when `backend/inventory.db` is missing.
- For intentional first-time initialization only, run:

```bash
ALLOW_DB_BOOTSTRAP=true ./start-all.sh
```

- To temporarily allow startup migrations/backfills (not recommended on production data), run backend with:

```bash
DB_STRICT_UNTOUCHED=false node server.js
```

## Backups (All Data)
- The desktop backup endpoint creates a local rollback snapshot containing:
- SQLite fallback data files under backend when present (including `.db`, `.db-wal`, `.db-shm`)
- Uploaded files under `backend/uploads`
- Backend environment file (`backend/.env`, saved as `config/backend.env`)
- Runtime logs (`backend.log`, `frontend.log`) when present
- Snapshot folder location: `~/Desktop/OilPalm-Backups/full-backup-<timestamp>`
- Restore is available from System Settings or API (`POST /api/system/backup/desktop/restore`) using a snapshot folder path.
- A safety backup is created automatically before restore starts.
- Restart backend after restore so the restored database is loaded.
