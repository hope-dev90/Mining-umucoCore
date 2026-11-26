# Mining.UmucoCore.rw

**Discover Rwanda Beneath the Surface.** Part of the UmucoCore ecosystem.

An independent frontend for Rwanda's geological heritage, rocks, minerals and mining. It runs on the **shared UmucoCore API**, which is included in this repository under `../backend`.

## How it plugs into UmucoCore

| Shared from UmucoCore | Where |
|---|---|
| API client (`apiFetch`, `apiJson`) | `src/shared/config/api.js` (copied) |
| Login, Google sign-in, profile | `src/shared/contexts/AuthContext.jsx` (copied), using the backend `/auth/*` |
| EN / RW / FR language system | `src/shared/contexts/LanguageContext.jsx` (copied); strings in `src/i18n/translations.js` |
| Design tokens, fonts, colours | `src/shared/styles/global.css` and `tailwind.config.js` (unchanged) |
| Logo | `src/shared/components/UmucoLogo.jsx` |
| AI assistant | `src/components/ChatWidget.jsx` (adapted) uses `/api/ai/chat` with `domain: "mining"` |
| Saved items | `/api/saved` with `mining_*` item types |

The mining-specific parts of the backend (in `../backend`):

- `backend/config/miningSchema.js` creates the `mining_*` tables and seeds starter content once.
- `backend/data/miningSeed.js` holds the starter content. Every record is marked **under_review**.
- `backend/controller/miningController.js` and `backend/routes/miningRoutes.js` serve `/api/mining/*`.

## Run locally

From the repository root:

```powershell
# 1. Backend (the UmucoCore API)
npm --prefix backend install
npm --prefix backend run dev     # http://localhost:5000

# 2. This app
npm --prefix frontend install
npm --prefix frontend run dev    # http://localhost:5174
```

`.env.local` points the app at `http://localhost:5000`. For production, set `VITE_API_BASE` and `VITE_UMUCO_URL` (see `.env.example`).

## Routes

`/` · `/minerals` · `/minerals/:slug` · `/rocks` · `/rocks/:slug` · `/map` · `/geology` · `/mining` · `/learn` · `/articles/:slug` · `/search` · `/login` · `/saved` · `/admin`

## Data governance

- Records keep these statuses separate: documented occurrence, historically mined, active production and commercial deposit.
- Every record carries `sources`, `verification_status` and `last_verified_at`. The UI shows a review notice until a record is verified.
- Map points are **district-level only**. `is_sensitive` locations are never returned by public endpoints.
- Admin changes are written to `mining_audit_log`. Delete archives a record and keeps it.
- Editor roles: `admin`, `mining_admin`, `mining_editor`.

## Before launch

- A geology editor must verify each seed record, add exact citations and mark it `verified`.
- A native speaker must review the Kinyarwanda UI strings and mineral names.
- Replace the illustrations with real specimen photos (`image_url`).
- Add `mining.umucocore.rw` to Google OAuth authorised origins.
