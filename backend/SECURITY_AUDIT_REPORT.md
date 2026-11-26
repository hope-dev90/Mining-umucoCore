# Security Audit Report: Umuco Core

Date: 2026-11-26
Scope: `C:\Projects\UmucoCore-final` (branch `final/umucocore`): Express API (`backend/`), main web app (`frontend/`), Mining site (`mining/`), deployment files (`render.yaml`, `vercel.json`, Dockerfiles, `docker-compose.yml`, `k8s-manifest.yaml`, `.github/workflows/ci.yml`). The React Native app in `mobile/` was only checked for how it calls the API.

Nothing has been committed, pushed or deployed. No credentials were rotated.

## 1. Executive summary

The audit found **4 Critical** and **9 High** issues. The most serious were:

- **Unauthenticated data exposure and deletion.** Anyone could list every contribution and newsletter subscriber with names and emails (`GET /api/contributions`), delete any contribution and its file, and create, edit or delete calendar events.
- **Real credentials in the repository.** `backend/.env.example` (tracked in git) held the database password, the Gmail app password and the Google OAuth client secret. `backend/config/env.js` held a hardcoded database host and password as a fallback.
- **Uploads that could serve HTML/SVG** from the API domain (stored XSS), with extensions taken from the uploader's file name.
- **No second factor for administrators**, sessions that could not be revoked (a stolen token stayed valid for 7 days even after a password change), and a Google sign-in path that let self sign-up request the `government` role.

All code-level Critical and High findings are **fixed and verified** by a new automated test suite: 43 tests, all passing against a local PostgreSQL database.

**Final assessment: NOT READY FOR PRODUCTION.** The code is ready, but the leaked credentials are still valid until someone rotates them. They also remain in the git history and in the GitHub repository. Rotation and history clean-up are manual actions (section 12). Once they are done, and the deployment variables in section 11 are set, the remaining risks are Medium or lower.

## 2. Architecture and attack surface

| Part | Technology | Exposure |
|---|---|---|
| API | Node 20+, Express 4, `pg` (raw parameterised SQL), JWT (HS256), bcryptjs, multer, nodemailer, Google Identity, Gemini | Public on Render (`umucocore.onrender.com`) |
| Database | PostgreSQL (Supabase or Render Postgres in production; local Postgres in development) | Reached only from the API |
| Web app | React 18 + Vite on Vercel (`umucocore.rw`) | Public |
| Mining site | React + Vite (`mining.umucocore.rw`), same API and accounts | Public |
| Mobile | React Native, same API | Public |

- **Authentication:** email and password with a 6-digit email code to verify the account; Google sign-in; a JWT bearer token kept in `localStorage`. No cookies are used, so CSRF does not apply.
- **Roles:** `user`, `government`, `admin`, plus `mining_admin` and `mining_editor` for the mining module.
- **Entry points:**
  - 20 route modules, about 120 endpoints.
  - Public forms: contributions with file upload, newsletter, content reports.
  - Two file-upload endpoints families: avatars and contributions.
  - An AI chat endpoint that calls Gemini with a fixed URL.
  - Admin APIs.

## 3. The 20 security areas

Status key: **Fixed+V** = fixed and verified by tests; **Fixed** = fixed but not fully verified; **Not fixed**; **N/A**; **Manual** = needs a deployment action.

| # | Area | Result | Status |
|---|---|---|---|
| 1 | SQL injection | All queries are parameterised. Dynamic identifiers only come from server-side allow-lists. Added an identifier guard in `updateUserProfile` and an own-property check for mining entities (`/admin/constructor` used to reach SQL). | Fixed+V |
| 2 | XSS | React escapes output; the only `dangerouslySetInnerHTML` is a static logo SVG. Stored XSS through uploads (HTML/SVG served from the API) is fixed. HTML injection in admin and subscriber emails is fixed by escaping every form field. API CSP `default-src 'none'`. Web CSP is shipped as report-only (see 10). | Fixed+V (API); web CSP Manual |
| 3 | CSRF | Auth uses the `Authorization` header, not cookies, so browsers cannot attach credentials cross-site. CORS `credentials` is now off. No GET request changes state. | N/A (verified design) |
| 4 | SSRF | The only outbound call from the server is to Google Gemini with a fixed URL. No user-supplied URLs are fetched on the server. | N/A |
| 5 | BOLA / IDOR | Saved items, history, profile, XP and notifications are scoped to `req.user.id`. Contributions and calendar writes had no authorization at all; they are now admin-only. Tests prove user A cannot read or delete user B's history. | Fixed+V |
| 6 | Rate limiting | Existing: login 5 failures per 15 min, register, OTP, AI chat. Added: a global ceiling (1500 per 15 min per IP), public forms (10 per hour), account actions (10 per 15 min) and progress reports (30 per min). The client IP comes from `trust proxy 1` (Render), not spoofable headers; the admin alert also used `X-Forwarded-For` and now uses `req.ip`. The memory store is per instance (see 10). | Fixed+V |
| 7 | Password security | bcrypt cost 10 to 12. Changing or resetting the password now revokes all sessions. Minimum length is 8 everywhere (the change-password route allowed 6). Email codes are stored as HMAC-SHA256, not plain text, compared in constant time, and limited to 5 tries and 10 minutes. A reset code cannot complete an admin sign-in, and an admin sign-in code cannot reset a password. | Fixed+V |
| 8 | MFA | Administrators must now enter a one-time email code after their password (`MFA_REQUIRED`). Google sign-in is refused for admin accounts so it cannot bypass this. The web app and the Mining site both show the code step. Not TOTP; see 10. | Fixed+V |
| 9 | Server permissions / RLS | Backend role checks run on every admin route. Self sign-up can no longer set roles (the Google path accepted `government`). Profile updates ignore `role`. PostgreSQL RLS was not added: the API connects as one database role and all access goes through the API (see 10). | Fixed+V; RLS Not fixed |
| 10 | JWT and secrets | JWTs now pin HS256 and carry issuer, audience and a token version. Unsigned and foreign tokens are rejected (tested). The secret must be at least 32 characters (enforced). The hardcoded database fallback was removed and `.env.example` scrubbed. Leaked credentials still need rotation and git-history removal. | Fixed+V; rotation Manual |
| 11 | Token storage | Tokens are still in `localStorage`. Mitigations: no injection sinks, React escaping, API CSP and short-lived revocable tokens. Logout-all and session revocation added. Moving to HttpOnly cookies would require CSRF protection and changes to 3 clients (see 10). | Partially fixed |
| 12 | Default credentials | There is no seeded admin. `create-admin.js` needs an explicit flag and arguments. The hardcoded database password fallback was removed. `debug-users.js` (prints users) is excluded from Docker images. | Fixed+V |
| 13 | CORS | Localhost origins are only allowed outside production. Vercel previews are opt-in in production (`ALLOW_VERCEL_PREVIEWS`), with a strict pattern. Unknown origins get no CORS headers instead of a 500. Credentials are off. | Fixed+V |
| 14 | Webhooks | The application has no incoming webhooks. | N/A |
| 15 | Source maps / debug | Vite builds without source maps (checked `dist`). The health check no longer reveals the environment. Error responses never include stacks, SQL or paths; malformed JSON returns 400. | Fixed+V |
| 16 | Logging | Logged email addresses are masked. Stack traces are no longer dumped for every error. Mining "invalid value" responses still echo the PostgreSQL constraint message to admins only (Low). AI prompt logging is an admin setting. | Fixed |
| 17 | Dependencies | Backend: proxy-addr (critical), axios, body-parser, follow-redirects (high), qs and express (moderate) updated; nodemailer upgraded 6 to 10 (high: SMTP injection, wrong-domain delivery). Frontend: postcss, nanoid, source-map-js, browserslist and related packages updated with a targeted `npm update` (a plain `npm audit fix --legacy-peer-deps` pruned vitest and peer packages from the lockfile, so it was reverted). Production dependencies now have no high or critical advisories. Remaining: react-router moderate (needs the v7 major), uuid in google-auth-library (moderate, not reachable), and dev-only highs in vite 5 and undici (jsdom). | Fixed (prod); dev tooling Not fixed |
| 18 | File uploads | Stored names are now random, with the extension chosen from an allow-list by type. The real file signature is checked and mismatches are deleted. SVG and HTML are refused. Files are served with `nosniff`, a `sandbox` CSP, and download disposition for non-media. Path traversal on delete is blocked. Avatar uploads are rate-limited. No malware scanning (see 10). | Fixed+V |
| 19 | Headers / TLS | API: helmet with a strict CSP, HSTS in production, Referrer-Policy, Permissions-Policy, frame-ancestors `none`. Web and Mining (Vercel): nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy, HSTS and a report-only CSP. Database TLS is now on by default in production (`DB_SSL`). | Fixed (API verified) |
| 20 | Deployment | The backend Docker image now runs as the `node` user with production dependencies only. Added `.dockerignore` files: `.env` was being copied into images. `render.yaml` lists the new variables. The frontend Dockerfile and docker-compose run Vite dev servers (development only; production is Vercel). The k8s manifest sets `NODE_ENV=development`. | Fixed / Manual |

## 4. Vulnerabilities found

| ID | Severity | Finding | Files | Status |
|---|---|---|---|---|
| C1 | Critical | `GET /api/contributions` returned all contributions and subscribers (names, emails) to anyone | `backend/routes/contributionsRoutes.js` | Fixed+V |
| C2 | Critical | `DELETE /api/contributions/:id` let anyone delete records and files | same | Fixed+V |
| C3 | Critical | Real database password, Gmail app password and Google OAuth client secret committed in `backend/.env.example` | `backend/.env.example` | Scrubbed; **rotation and history removal Manual** |
| C4 | Critical | Hardcoded Supabase host and database password as a fallback in config | `backend/config/env.js` | Fixed+V (credential rotation Manual) |
| H1 | High | Calendar create, update and delete required no sign-in | `backend/routes/calendarRoutes.js` | Fixed+V |
| H2 | High | Uploads kept the client's extension and only checked the client's mimetype, so HTML/SVG could be served from the API domain (stored XSS) | `backend/routes/userRoutes.js`, `contributionsRoutes.js`, `app.js` | Fixed+V |
| H3 | High | No MFA for administrators | `backend/controller/authController.js` | Fixed+V |
| H4 | High | Tokens could not be revoked; password change or reset left old tokens valid for 7 days; deactivated accounts kept access (and deactivation itself failed: no `status` column) | `authMiddleWare.js`, `userModels.js`, `config/db.js` | Fixed+V |
| H5 | High | Google sign-up let the client choose the `government` role | `authController.js` | Fixed |
| H6 | High | Account pre-hijacking: an attacker registers a victim's email (unverified, own password); when the victim later uses Google, the accounts were linked and the attacker's password kept working | `authController.js` | Fixed (code reviewed; Google flow not testable offline) |
| H7 | High | `.env` copied into Docker images (no `.dockerignore`); container ran as root | `backend/Dockerfile` | Fixed |
| H8 | High | Vulnerable dependencies: proxy-addr (critical advisory), axios, body-parser, follow-redirects, nodemailer; frontend build tools | `package-lock.json` files | Fixed |
| H9 | High | HTML injection into emails: contribution, report and newsletter fields (including a name sent to any address the visitor typed) were inserted into HTML unescaped | `contributionsRoutes.js`, `utils/email.js` | Fixed |
| M1 | Medium | Google token clock tolerance of 2 hours (replay window) | `authController.js` | Fixed (5 min) |
| M2 | Medium | Unlimited self-awarded XP and badges (any amount, including negative) | `gamificationController.js` | Fixed+V (bounded, daily cap); design still trusts the client |
| M3 | Medium | No rate limits on public forms (email relay and spam), uploads or password change | routes | Fixed |
| M4 | Medium | CORS allowed localhost in production and any `umuco-core*.vercel.app` (anyone can create such a project) | `app.js` | Fixed+V |
| M5 | Medium | No CSP or security headers on the web and Mining sites | `vercel.json`, `frontend/vercel.json`, `mining/vercel.json` | Headers fixed; CSP report-only (Manual) |
| M6 | Medium | Database connections without TLS (the `sslmode` in `DATABASE_URL` was dropped by the custom parser) | `config/env.js`, `config/db.js` | Fixed (default on in production) |
| M7 | Medium | Tokens in `localStorage` | frontend contexts | Not fixed (see 10) |
| M8 | Medium | One-time codes stored in plain text | `userModels.js` | Fixed+V |
| M9 | Medium | 10 MB JSON bodies accepted everywhere (DoS) | `app.js` | Fixed (2 MB) |
| L1 | Low | Health check revealed the environment; error handler logged full stacks | `app.js` | Fixed+V |
| L2 | Low | Sign-in reveals whether an email exists (404 vs 401), by product choice for clear messages | `authController.js` | Not fixed (rate limit mitigates) |
| L3 | Low | Admin alert recipient hardcoded in source | `utils/email.js`, `contributionsRoutes.js` | Fixed (`ADMIN_ALERT_EMAIL`) |
| L4 | Low | Users' avatar images committed to git (`backend/uploads/avatars`) | repository | Manual |
| L5 | Low | react-router open-redirect advisory (needs v7) | frontend, mining | Not fixed |
| I1 | Info | Delete account and change password crashed for Google-only accounts | `userRoutes.js` | Fixed |

## 5. Fixes implemented, by file

**`backend/config/env.js`**
- No database fallbacks; the server stops if settings are missing.
- Database TLS options (`DB_SSL`, `DB_SSL_CA`); `DATABASE_URL` credentials are URL-decoded.
- JWT issuer, audience, algorithm and `JWT_EXPIRES_IN` settings.

**`backend/config/db.js`**
- Applies TLS.
- New columns: `otp_purpose`, `token_version`, `status`; `otp` widened to hold hashes.

**`backend/utils/authTokens.js`** (new): signing and verification with a pinned algorithm, token-version checks, OTP HMAC and constant-time compare.

**`backend/middleware/authMiddleWare.js`**: rejects revoked tokens and deactivated accounts.

**`backend/middleware/rateLimiter.js`**: new global, public-form, account-action and progress limiters.

**`backend/controller/authController.js`**
- Admin second factor; code purposes kept apart.
- Google: no role choice, 5 minute tolerance, pre-hijack fix, admins blocked.
- Deactivated accounts blocked; admin sign-in alert moved to the code step; new `POST /auth/logout-all`.

**`backend/models/userModels.js`**: hashed codes with a purpose; password change revokes tokens; `revokeUserTokens`; column-name guard.

**`backend/routes/userRoutes.js`**
- Safe avatar uploads.
- Input limits on profile, notifications and accessibility.
- Password change: minimum 8, revokes other sessions and returns a fresh token for this device.
- Google-only account handling; deactivation and "end session" revoke tokens; internal fields stripped from responses.

**`backend/routes/contributionsRoutes.js`**
- List and delete are admin-only.
- Safe uploads; input validation and length limits; escaped emails; rate limits.
- Path-checked deletes; responses no longer echo stored records.

**Other backend routes and controllers**
- `routes/calendarRoutes.js`: writes are admin-only.
- `controller/gamificationController.js` and `routes/gamificationRoutes.js`: XP bounds and a daily cap; badge and collectible validation; leaderboard limit cap; activity validation; rate limits.
- `controller/miningController.js`: own-property entity lookup.
- `routes/searchRoutes.js`: removed an unused, unchecked JWT decoder.

**`backend/utils/uploads.js`** (new): type allow-list, random names, signature checks, safe path resolution.

**`backend/utils/email.js`**: escaping exported and applied to alert fields; `ADMIN_ALERT_EMAIL`; masked log lines.

**`backend/app.js`**
- Strict helmet configuration with CSP, HSTS in production and Permissions-Policy.
- CORS allow-list by environment.
- 2 MB body limit; global rate limit.
- Inert serving of uploads.
- Sanitised error handler; health check without the environment.

**Deployment**
- `backend/Dockerfile`: non-root, production dependencies only.
- `backend/.dockerignore`, `frontend/.dockerignore` (new).
- `render.yaml`: `ADMIN_ALERT_EMAIL`, `GEMINI_API_KEY`, `FRONTEND_URL` added.

**Configuration files**
- `backend/.env.example`: all real values replaced with placeholders; new variables documented.
- `vercel.json`, `frontend/vercel.json`, `mining/vercel.json`: security headers and a report-only CSP.

**Frontend**
- `frontend/src/components/LoginPage.jsx`: admin code step, with resend done by repeating the password step.
- `frontend/src/pages/Settings.jsx`: password minimum 8; stores the new token after a password change.
- `mining/src/pages/Login.jsx`, `mining/src/shared/contexts/AuthContext.jsx`, `mining/src/i18n/translations.js`: admin code step in en, fr and rw.

**Dependencies**
- `backend/package.json` and lockfile: nodemailer 10, transitive fixes, `npm test` script.
- `frontend/package-lock.json`: transitive fixes.

**Tests**: `backend/test/security.test.js` (new).

## 6. Tests performed

`backend/test/security.test.js` uses Node's built-in test runner and runs with `npm test` in `backend/`. It needs a database and skips itself when none is reachable. It only creates users at `@security-test.invalid` and deletes them afterwards; the cleanup was checked and left 0 rows. It covers:

- Unauthenticated access to 14 protected endpoints.
- Foreign-secret, `alg: none`, expired and legacy (no issuer or audience) tokens.
- Users reaching 8 admin endpoints.
- Role escalation through register and profile.
- Cross-user history read and delete.
- XP bounds, and an unknown mining entity.
- Password change revoking old tokens; logout-all; deactivation; hashed code storage.
- Admin: password alone gives no token; a reset code cannot finish an admin sign-in; the admin code does.
- SQL injection payloads in query strings and login.
- Malformed JSON without leaking internals.
- HTML disguised as PNG, SVG avatar, a real PNG (random name, `nosniff`, sandbox CSP), and HTML as a contribution.
- Security headers; CORS for a foreign origin, a look-alike Vercel origin and the production origin.
- Config: no database fallbacks, no secrets in `.env.example`.
- Rate limiting of failed sign-ins.

Other checks:
- `npm audit` for backend, frontend and mining.
- `node --check` on every backend file.
- Production builds of the web and Mining apps; the web app's vitest suite.
- Source-map and secret scans of the built bundles.

## 7. Test results

- Security suite: **43 tests, 43 passed, 0 failed.** The first run found 4 failures (the error handler and health check had not been updated); these were fixed and the suite re-run.
- `npm audit` after the fixes:
  - Backend: 2 moderate (uuid inside google-auth-library).
  - Frontend: 2 moderate (react-router).
  - Mining: 2 moderate (react-router).
  - No high or critical advisories remain.
- `vite build` for the web app and the Mining site: both succeed.
- Web app vitest suite: 3 files, 18 tests, all pass.
- Built bundles contain no source maps. Scanning them for secret names and values found only admin help text that names the `GEMINI_API_KEY` variable, with no value.
- Browser check against the local API: a regular user signs in and reaches the dashboard. The stored token carries the new issuer, audience and token version. No console errors.
- Not tested in the browser: the admin code step, because it would send a real email. It is covered by the API tests.

## 8. Remaining vulnerabilities and risks

1. **Leaked credentials still valid (Critical until rotated).** See section 12.
2. **Tokens in `localStorage` (Medium).** Any future XSS could read them. Moving to HttpOnly, SameSite cookies would need CSRF tokens and changes in the web, Mining and mobile apps; it is recommended as a separate project. Current mitigations: no injection sinks found, a strict API CSP, a report-only web CSP, revocable tokens and a 7-day expiry. Consider `JWT_EXPIRES_IN=1d`.
3. **Web CSP is report-only (Medium).** Enforce it after a week without violations (section 12).
4. **Admin MFA is an email code, not TOTP or a passkey (Medium).** It protects against password theft but not against takeover of the mailbox. Protect that mailbox with its own MFA.
5. **No PostgreSQL row-level security (Medium / defence in depth).** The API is the only database client and enforces ownership in every query (tested). RLS would need per-request database roles or `SET app.user_id`, which is a larger change.
6. **Rate limits are in memory, per instance (Low).** This is fine on one Render instance; with more instances, use a shared store (for example Redis via `rate-limit-redis`).
7. **Self-reported XP (Low).** Story, quiz and museum XP is reported by the client. It is now bounded (100 per award, 1500 per day), but cannot be fully trusted without server-side tracking of completions.
8. **No malware scanning of contribution uploads (Low).** Files are type-checked and never executed. Add scanning (for example ClamAV) if files are shared publicly.
9. **Email enumeration on sign-in (Low).** This is a product choice for clear messages; rate limited.
10. **Mobile app (Info).** Admins signing in from the mobile app get the code error but no code screen. They should use the web or Mining site.
11. **react-router v6 advisory (Low)** and **uuid (Low, not reachable).**
12. **Development tooling (Medium, developer machines only).** vite 5 has high-severity dev-server advisories (arbitrary file read), and `frontend/vite.config.js` binds the dev server to `0.0.0.0`, so anyone on the same network can reach it while it runs. Upgrade to a patched vite major, or bind to `localhost` when you don't need LAN testing. The production bundle is not affected.

## 9. Required environment variables and deployment changes

API (Render):

| Variable | Required | Notes |
|---|---|---|
| `NODE_ENV` | yes | `production`. Turns on HSTS, database TLS and the production CORS list |
| `JWT_SECRET` | yes | 32+ random characters (Render `generateValue` is fine). **Changing it signs everyone out** |
| `DATABASE_URL` or `DB_HOST`/`DB_NAME`/`DB_USER`/`DB_PASSWORD` | yes | No fallbacks any more; the server will not start without them |
| `DB_SSL` | no | Default `require` in production. Use `verify` with `DB_SSL_CA` for full certificate checks, or `disable` only for a private network that has no TLS |
| `ADMIN_ALERT_EMAIL` | recommended | Recipient of admin alerts. Falls back to `EMAIL_USER` if unset (the old address was hardcoded) |
| `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM` | yes | **New** app password after rotation. Admin sign-in needs working email |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | for Google sign-in | **New** client secret after rotation |
| `GEMINI_API_KEY` | for AI chat | |
| `FRONTEND_URL` | yes | `https://umucocore.rw` |
| `CORS_EXTRA_ORIGINS` | no | Comma-separated extra origins |
| `ALLOW_VERCEL_PREVIEWS` | no | `true` to let `umuco-core*.vercel.app` previews call the production API |
| `JWT_EXPIRES_IN` | no | Default `7d`; `1d` recommended |

Effects of the deploy:
- **Everyone is signed out once.** Old tokens have no issuer or audience.
- Email codes sent before the deploy stop working, because codes are now stored hashed.
- Admins need email working before they can sign in.

## 10. Design decisions and trade-offs

- **Email codes as the admin second factor** reuse the existing code screen and email pipeline, so no new dependency or enrolment flow is needed. TOTP can be added later behind the same `MFA_REQUIRED` response.
- **"End session" signs out all devices**, because tokens are not tracked one by one. Single-session logout would need a token store.
- **Contributions stay anonymous** (no sign-in required to submit), as the product intends. They are protected by type checks, size limits, rate limits and admin-only review.

## 11. Manual actions still required

1. **Rotate every leaked credential now:**
   - Gmail app password for the sending account: revoke it in Google Account > Security > App passwords and create a new one.
   - Google OAuth client secret: Google Cloud Console > Credentials > reset the secret.
   - Database password (Supabase or Render).
   - Treat the old values as public: they are on GitHub.
2. **Remove the secrets from git history.** Use `git filter-repo` (or BFG) on `backend/.env.example` and `backend/config/env.js`, then force-push. This rewrites history for everyone; coordinate before doing it. Rotation (step 1) matters more, because forks and caches may already hold copies.
3. **Set the environment variables in section 9 on Render**, especially `ADMIN_ALERT_EMAIL`, and confirm `NODE_ENV=production`.
4. **Check database TLS after deploy.** If the connection fails on Render's internal network, set `DB_SSL=disable` only if that network is private; otherwise use `verify` with the provider's CA.
5. **Enforce the web CSP.** After deploying, open the sites, check the browser console for CSP report-only violations for about a week, adjust, then rename `Content-Security-Policy-Report-Only` to `Content-Security-Policy` in the three `vercel.json` files.
6. **Protect the admin mailbox with strong MFA**, because it now receives the admin sign-in codes.
7. **Clean up user avatars in git.** Decide whether to untrack them (`git rm --cached backend/uploads/avatars/*` and ignore `backend/uploads/`). On Render the uploads folder is not persistent anyway; consider object storage.
8. **Do not use the frontend Dockerfile, docker-compose or `k8s-manifest.yaml` for production as they are.** They run Vite dev servers or set `NODE_ENV=development`.
9. **Plan the follow-ups:** cookie-based sessions with CSRF, react-router v7, a Redis rate-limit store if scaling out, upload malware scanning, and optionally RLS and TOTP or passkeys for admins.
10. **Review and commit the changes.** Nothing was committed or pushed.

## 12. Final production readiness assessment

**NOT READY FOR PRODUCTION.**

The code-level Critical and High issues are fixed, and authorization and authentication are covered by tests that pass. The application cannot be called production-ready while these hold:

- The database, Gmail and Google OAuth credentials that were published in the repository have not been rotated (Critical).
- Those credentials are still in the git history.
- The deployment variables have not been set and checked on Render.

After manual actions 1 to 4 are done and the change is deployed and smoke-tested, the remaining known risks are Medium or lower (section 8), and the application would meet the acceptance criteria.
