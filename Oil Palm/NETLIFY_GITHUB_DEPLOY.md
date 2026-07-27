# Netlify + GitHub Deploy

This deploys the React frontend and Express API together on Netlify. The Express API runs as a Netlify Function, while Supabase remains the Postgres database.

## 1. Push to GitHub

Create a new GitHub repository, then from this folder:

```bash
git init
git add .
git commit -m "Prepare Netlify frontend deploy"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

Do not commit `backend/.env`, local SQLite databases, `node_modules`, `frontend/dist`, logs, or local uploads. The `.gitignore` file blocks these.

## 2. Deploy on Netlify

In Netlify:

1. Add new site > Import an existing project.
2. Choose GitHub and select this repository.
3. Netlify should read `netlify.toml` automatically.
4. Add these environment variables:

```text
DB_PROVIDER=postgres
DATABASE_URL=postgresql://...
JWT_SECRET=...
ALLOWED_ORIGINS=https://YOUR-NETLIFY-SITE.netlify.app
```

`VITE_API_BASE_URL` is no longer required. The frontend calls same-origin `/api`, and `netlify.toml` routes `/api/*` to the Netlify Function.

After Netlify gives you a final custom domain, add that domain to `ALLOWED_ORIGINS` too.

## 3. Netlify Build Settings

Netlify should read `netlify.toml` automatically:

```text
Build command: npm --prefix backend ci --no-audit --no-fund && npm --prefix frontend ci --no-audit --no-fund && npm --prefix frontend run build
Publish directory: frontend/dist
Functions directory: backend/netlify/functions
```

## 4. Verify

After deploy:

1. Visit the Netlify URL.
2. Open browser DevTools > Network.
3. Confirm API calls go to `https://YOUR-NETLIFY-SITE.netlify.app/api/...`.
4. Login and check Dashboard, Inventory, Stock, Seedlings, Fields, Registers, Logs, and Settings.
5. Confirm `https://YOUR-NETLIFY-SITE.netlify.app/health` returns `{"status":"ok"}`.
