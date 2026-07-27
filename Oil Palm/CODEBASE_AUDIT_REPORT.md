# Oil Palm Codebase Audit Report

**Date:** June 28, 2026
**Stack:** React/Vite frontend, Express backend, Supabase/Postgres primary database
**Scope:** Technical quality, accessibility, performance, theming, responsive behavior, dependency health, and stale-code cleanup.

## Audit Health Score

| # | Dimension | Score | Key Finding |
|---|---:|---:|---|
| 1 | Accessibility | 2/4 | Icon-only buttons and several form controls still need stronger labels/focus states. |
| 2 | Performance | 3/4 | Build passes and chunks are split; remaining Vite major upgrade is deferred. |
| 3 | Responsive Design | 3/4 | Main layout is responsive, but dense tables and admin panels need mobile overflow QA. |
| 4 | Theming | 2/4 | Many hard-coded Tailwind colors remain; no formal token/dark-mode system yet. |
| 5 | Anti-Patterns | 2/4 | Heavy glass/neumorphic styling and oversized rounded cards still read decorative in places. |
| **Total** |  | **12/20** | **Acceptable, significant cleanup still recommended** |

## Anti-Patterns Verdict

The app no longer reads as a generic starter, but it still has noticeable AI-era styling tells: glass panels, large rounded cards, decorative blur/glow surfaces, and repeated card/table compositions. For an operational inventory app, a quieter, denser interface would likely feel more trustworthy and faster to scan.

## Executive Summary

- Builds pass for both frontend and backend.
- Local HTTPS login through the frontend proxy works.
- Backend `npm audit` is clean after safe dependency fixes.
- Frontend audit has 2 remaining advisories tied to Vite/esbuild tooling that require a major upgrade path.
- Removed unused frontend dependencies: `lucide-react`, `tailwind-merge`, and `vite-plugin-pwa`.
- Added a retiring `sw.js` to clear old PWA caches from browsers that previously loaded the app.
- Added chunk splitting to reduce the single large JS bundle warning.
- Updated stale local API URL and login page copy from the old Mac Mini-only setup.

## Detailed Findings

### P1, Frontend Build Tool Advisories

**Location:** `frontend/package.json`, `frontend/package-lock.json`
**Category:** Performance / Security
**Impact:** `npm audit` still reports advisories through `vite` and `esbuild`. The remaining fix requires a major upgrade to Vite, so it should be handled as a planned dependency migration rather than forced during cleanup.
**Recommendation:** Schedule a Vite upgrade pass and browser-regression test the production build afterward.
**Suggested command:** `/harden`

### P1, Design System Drift

**Location:** `frontend/src/index.css`, `frontend/src/pages/*.jsx`
**Category:** Theming / Anti-Pattern
**Impact:** Colors, surfaces, shadows, and radii are repeated directly in class strings. This makes future visual cleanup slow and increases inconsistency risk.
**Recommendation:** Extract shared surface, button, table, and status styles into reusable components or tokens.
**Suggested command:** `/extract`

### P2, Accessibility Gaps In Dense Controls

**Location:** `frontend/src/pages/Fields.jsx`, `frontend/src/pages/StockMovement.jsx`, `frontend/src/pages/Settings.jsx`
**Category:** Accessibility
**Impact:** Several small icon buttons and dense checkbox controls rely on visual context. Keyboard and screen-reader users may have unclear action names.
**Recommendation:** Add `aria-label`/visible text where needed, ensure 44px touch targets, and improve modal focus management.
**Suggested command:** `/harden`

### P2, Mobile Table Density

**Location:** `frontend/src/pages/Inventory.jsx`, `frontend/src/pages/StockMovement.jsx`, `frontend/src/pages/Seedlings.jsx`, `frontend/src/pages/Logs.jsx`
**Category:** Responsive
**Impact:** Operational tables can still be cramped on narrow screens and may require horizontal scanning.
**Recommendation:** Add mobile table/card variants for the most-used workflows.
**Suggested command:** `/adapt`

### P2, Stale Deployment Documentation Risk

**Location:** `API_ENDPOINTS.md`, `NETLIFY_GITHUB_DEPLOY.md`, `README.md`
**Category:** Maintainability
**Impact:** Incorrect endpoint or hosting guidance can send the frontend to the wrong backend, which has already caused login confusion.
**Recommendation:** Keep deployment docs focused on current Netlify + backend host + Supabase setup.
**Suggested command:** `/clarify`

## Patterns & Systemic Issues

- Styling is mostly inline Tailwind composition rather than reusable UI primitives.
- Frontend has no automated lint/test/a11y gate, so regressions are caught manually.
- The old PWA service worker has been retired to reduce stale-cache risk after deploys.
- Backend still carries SQLite compatibility for rollback safety; do not remove it unless rollback requirements change.

## Positive Findings

- Supabase/Postgres migration is verified and login works locally.
- JWT secret is required at startup, no hardcoded fallback remains.
- Backend CORS is configurable through `ALLOWED_ORIGINS`.
- Backend request body limits are present.
- Restore-point and migration paths are ignored from Git and preserved locally.
- Role and module permissions are consistently enforced by middleware.

## Recommended Actions

1. **[P1] `/harden`** — Upgrade Vite/PWA tooling safely and add a dependency audit checklist.
2. **[P1] `/extract`** — Extract repeated buttons, panels, status badges, and table patterns into reusable UI components.
3. **[P2] `/adapt`** — Improve mobile behavior for tables and dense admin screens.
4. **[P2] `/clarify`** — Refresh deployment docs around Netlify, backend URL, CORS, and Supabase.
5. **[P3] `/polish`** — Final visual pass after the structural cleanup.

You can ask me to run these one at a time, all at once, or in any order you prefer.

Re-run `/audit` after fixes to see your score improve.
