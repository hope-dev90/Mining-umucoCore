# Mining.UmucoCore

**Discover Rwanda Beneath the Surface.** Rwanda's geological heritage, rocks, minerals and mining, part of the UmucoCore ecosystem.

```
Mining-umucoCore/
  frontend/   React + Vite site (mining.umucocore.rw)
  backend/    Express API (the shared UmucoCore API; mining lives under /api/mining)
```

The backend is the same API that serves UmucoCore.rw: accounts, sign-in (`/auth/*`), saved items, the AI assistant and the mining endpoints all live there, so one account works on both sites.

## Run locally

Requirements: Node.js 20 or newer, PostgreSQL.

```powershell
# Backend
Copy-Item backend/.env.example backend/.env   # then fill in the values
npm --prefix backend install
npm --prefix backend run dev                  # http://localhost:5000

# Frontend
Copy-Item frontend/.env.example frontend/.env.local   # VITE_API_BASE=http://localhost:5000
npm --prefix frontend install
npm --prefix frontend run dev                         # http://localhost:5174
```

## Tests and builds

```powershell
npm --prefix backend test          # security regression tests (needs the database from backend/.env)
npm --prefix frontend run build
```

## Deploy

- **Backend:** Render, using `render.yaml` (root directory `backend`). Set the secrets listed there in the Render dashboard; never commit them.
- **Frontend:** Vercel with root directory `frontend`. Set `VITE_API_BASE` (the API URL) and `VITE_UMUCO_URL`. `frontend/vercel.json` adds the security headers.

Configuration reference: `backend/.env.example` and `frontend/.env.example`. The security review and the list of deployment requirements are in `backend/SECURITY_AUDIT_REPORT.md`.

More about the site itself: `frontend/README.md`.
