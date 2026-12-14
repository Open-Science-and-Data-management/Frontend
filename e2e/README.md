# End-to-end tests

These drive the real app against a real backend. Nothing is mocked, and by
default they make no AI calls, so they cost no tokens.

## Running

1. Start the backend, then `npm run dev` (Vite proxies `/api` to `BACKEND_URL`).
2. Give the tests two accounts on that backend, a researcher and a committee
   member who reviews the researcher's institution:

   ```sh
   export E2E_RESEARCHER_USERNAME=...
   export E2E_RESEARCHER_PASSWORD=...
   export E2E_COMMITTEE_USERNAME=...
   export E2E_COMMITTEE_PASSWORD=...
   # Optional: where the app runs (default http://localhost:5173)
   export E2E_BASE_URL=http://localhost:5173
   ```

3. `npm run test:e2e`. The first time, install the browser with
   `npx playwright install chromium`.

Without the accounts the tests are skipped, not failed, so CI stays green when
no backend is available.

One test analyzes a proposal with the AI and checks that the app opens the DCC
checklist (`e2e/dcc.spec.ts`). It is skipped unless you opt in:

```sh
export E2E_WITH_AI=1
```

It needs the backend's real AI model (with `ai.mock = true` the canned answer
isn't a plan draft, so no plan is created), it spends tokens, and embedding the
proposal takes about a minute. On a machine without CUDA it also needs the
backend's CPU fallback for embedding to work.

## What they do to the backend

Each run creates a project and two plans with unique names, submits both, and
has the committee approve one and send the other back. Use a development
database.

## Known backend limits the tests work around

- The backend revokes a session on its second token refresh, so the tests
  move around with client-side navigation and keep full page reloads to the
  one test that checks session restore.
- A plan sent back on its first submission can't be submitted again. The
  "sent back" test checks that the app says so; update it when the backend
  allows resubmitting.
