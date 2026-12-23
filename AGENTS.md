# Repository Guidelines

## Project Overview

dmp-researcher: the React web frontend for a university Research Data Management platform. Researchers turn a `.docx` proposal into a maDMP draft, submit it for committee review, and work through the tasks an approved plan generates; the committee reviews in the same app. Everything lives on the backend ([uni-backend](https://github.com/Open-Science-and-Data-management/Backend), a separate repository with its own owner); the browser holds only a session cache. What the backend accepts and returns is described in `docs/frontend-api/`.

## Architecture & Data Flow

- React 18 + TypeScript, Vite 6, React Router 7 (browser history), Zustand, Zod + React Hook Form, Tailwind CSS 4 + Radix UI.
- Request flow: page/component → store action (`src/store/`) → resource module (`src/api/<resource>Api.ts`) → `src/api/http.ts` → `/api` (Vite proxies it to `BACKEND_URL`; production serves the API on the same origin).
- Sessions: the access token lives in memory only; the refresh token is an httpOnly `SameSite=Strict` cookie (the Vite proxy rewrites its path from `/auth` to `/api/auth`). `http.ts` refreshes once on an expired token and retries.
- Tabs take turns for the refresh cookie: an in-tab queue plus the Web Lock `thai-dmp:auth-refresh` (secure contexts only). Sign-in, register, refresh and sign-out each give up after 4 s (`SIGN_IN_TIMEOUT_MS`, `REFRESH_TIMEOUT_MS`, `SIGN_OUT_TIMEOUT_MS`) so a stuck request can't hold the lock.
- Identity: a tab shows only who the server confirmed for it (`src/config/current-user.ts`, session epoch; tab identity in `sessionStorage` `dmp-researcher/tab-user`). When it can't tell, it fails closed: signed out, never another person's data.
- Stores hold what the server returned; `src/store/persist.ts` is how they save to browser storage. Server errors arrive as `{error:{type,code,message,param?}}` and are turned into words by `src/api/errorText.ts`.
- UI text is Thai by default with English available: messages live in `src/i18n/messages/<area>.ts`, dates in `src/i18n/dates.ts`.

## Key Directories

- `src/api/` — HTTP client (`http.ts`), one module per backend resource, AI streaming (`aiStream.ts`).
- `src/store/` — Zustand stores (`authStore`, `dmpStore`, `projectStore`, `taskStore`, `notificationStore`, `chatStore`, `toastStore`, ...).
- `src/pages/`, `src/routes/` (`AppRoutes.tsx`, `planRoutes.tsx`), `src/layouts/`, `src/components/<feature>/`, `src/components/ui/`.
- `src/config/` — roles, plan rules, field policies, current user/session.
- `src/schemas/` (Zod) and `src/types/` (inferred types).
- `src/i18n/` — locale, messages, dates.
- `src/test/` — Vitest setup (`setup.ts`) and shared test helpers (`playedBrowser.ts`).
- `e2e/` — Playwright specs, `e2e/support.ts`, the stack in `e2e/ci/` (`run.sh`, `compose.yml`, `seed.mjs`); see `e2e/README.md`.
- `docs/frontend-api/` (API per resource), `docs/project-erd.md`.

## Development Commands

```bash
npm ci
npm run dev          # Vite on :5173, needs the backend on BACKEND_URL (default http://localhost:3000)
npm run lint         # eslint .
npm run typecheck    # tsc --noEmit && tsc --noEmit -p e2e
npm test             # vitest run
npm test -- src/api/http.test.ts   # one file
npm run build        # tsc && vite build
e2e/ci/run.sh        # Playwright against a throwaway stack (Docker); e2e/ci/run.sh two-tabs for one spec
```

Env: `.env` (from `.env.example`) holds `VITE_API_URL` (default `/api`) and `BACKEND_URL` (dev proxy target). The AI key belongs to the backend's `.env`, never to this repository.

## Code Conventions & Common Patterns

- **Formatting**: Prettier with default settings (`.prettierrc` is `{}`). Some files predate it (`src/api/http.ts`, `src/api/aiStream.ts`): edit those by hand rather than reformatting the whole file, so a diff shows only the change.
- **Imports**: alias `@/*` → `src/*`.
- **Text the user sees**: through `src/i18n/messages/`, never hard-coded in a component. Toasts are rendered from their `messages` descriptors; their plain string fields are compatibility snapshots.
- **Errors**: let `http.ts` raise `ApiError` (`status`, `code`); show them with `errorText.ts`. A network failure or timeout (`code: "network"`) is not a sign-out.
- **Identity**: anything written for a person (stores, persisted cache, toasts) is checked against the current session first, so a late answer for someone who has signed out or been replaced is dropped.
- **API**: follow `docs/frontend-api/`; a change the backend would have to make goes to the backend's owner first, not round it in the frontend.
- **ไม่มีคอมเมนต์ในโค้ด**: ห้ามเขียนคอมเมนต์ (บรรทัดเดียว, block, JSDoc) ในไฟล์ `.ts` และ `.tsx` ทุกประเภท รวมถึง test และ e2e เพราะโค้ดอัปเดตแล้วคอมเมนต์ไม่ตาม เกิดคอมเมนต์ล้าสมัยหลอกใจ ถ้าโค้ดอ่านเข้าใจยาก ให้แก้ชื่อตัวแปร/ฟังก์ชัน/test หรือย้ายตรรกะไปฟังก์ชันที่ตั้งชื่อชัด ส่วนเหตุผลเชิงออกแบบให้เขียนใน `docs/` หรือ README ของโฟลเดอร์นั้นแทน โค้ดเดิมที่ยังมีคอมเมนต์อยู่จะลบเป็นงานแยก ระหว่างนี้ห้ามเพิ่มคอมเมนต์ใหม่ในโค้ดที่เขียนหรือแก้

## Important Files

- `src/index.tsx`, `src/App.tsx` (session check on boot, the check-failed screen), `src/routes/AppRoutes.tsx`.
- `src/api/http.ts` — tokens, refresh, the turn queue and Web Lock, time limits.
- `src/api/authApi.ts`, `src/store/authStore.ts` — sign-in, register, sign-out, session check.
- `src/config/current-user.ts` — session epoch and current user.
- `vite.config.ts` (dev proxy, cookie path rewrite, Vitest config), `playwright.config.ts`, `eslint.config.js`, `.github/workflows/ci.yml`.

## Runtime/Tooling Preferences

- npm with `package-lock.json` (CI uses `npm ci` on Node 22).
- Strict TypeScript; the E2E code has its own `e2e/tsconfig.json`.
- Vitest with jsdom (`src/test/setup.ts`); Playwright 1.65, Chromium only.

## Testing & QA

- Unit and screen tests sit next to the code as `*.test.ts(x)`. Use deferred promises and fake timers to control timing, never sleeps; tests for races (tabs, late answers, time limits) control the order of events explicitly.
- Write the test first and watch it fail on the old code. A test that passes before the change proves nothing.
- A test that already exists is not changed to make new code pass; when one conflicts with a change, stop and raise it.
- Anything about sessions, cookies or tabs is also checked in real Chromium: `e2e/two-tabs.spec.ts` runs two tabs of one browser against the real backend over HTTPS (`e2e/tabs-proxy.ts`), because Web Locks exist only in secure contexts.
- E2E: `e2e/ci/run.sh` starts Postgres, the backend and Vite in Docker, seeds two accounts and runs Playwright with `workers: 1` and `retries: 0`.
- CI (`.github/workflows/ci.yml`): lint, typecheck, unit tests and build on every push to `main` and every pull request. E2E does not run in CI yet.
