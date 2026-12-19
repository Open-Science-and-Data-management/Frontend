# End-to-end tests

These drive the real app against a real backend. Nothing is mocked, and by
default they make no AI calls, so they cost no tokens.

## Running everything in Docker (what CI does)

```sh
frontend/e2e/ci/run.sh                 # the whole suite
frontend/e2e/ci/run.sh plan-identity   # one spec; other arguments go to playwright
```

It needs Docker and `node_modules` in `frontend/` and `backend/`. It starts
its own stack (`e2e/ci/compose.yml`, project `thai-dmp-e2e`): a throwaway
Postgres in tmpfs, the backend from source with `ai.mock` and `rdm.mock` on,
the app on Vite, and the Playwright image. It makes its two accounts
(`e2e/ci/seed.mjs`), runs the tests, prints the backend log if they fail,
and removes the stack either way. It never touches the deployed stack in the
repo root's `docker-compose.yml`, its database or its passwords.

`.github/workflows/e2e.yml` runs the same script on every pull request.

## Running against a backend you started yourself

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

## What `plan-identity.spec.ts` covers

Which plan a tab is on (audit F5), with autosave and its merge underneath:
two tabs on two plans, a reload, a link opened in a new browser, Back after
archiving, an old `/dmp/create` URL, an unknown plan id, a slow answer for a
plan already left, two tabs editing different fields of one plan, and a save
to a plan archived in another tab (409 `plan_archived`).

## What `plan-conflict.spec.ts` covers

Two tabs changing the same parts of one plan (audit F8). The tab that saves
second is shown each clash (before, its own value, the saved one). The server
keeps the first tab's value until Apply. The spec runs Keep mine and Keep
server once each, then two clashes picked differently next to fields that
only one tab changed, and checks the result on the server and in the other
tab.

## Known backend limits the tests work around

- Full page loads used to cost a session (a second token refresh revoked it).
  Since the refresh-rotation fix (audit F3) the plan-identity tests reload
  and open links freely; the older specs still move around client-side.
- A plan sent back on its first submission can't be submitted again. The
  "sent back" test checks that the app says so; update it when the backend
  allows resubmitting.
