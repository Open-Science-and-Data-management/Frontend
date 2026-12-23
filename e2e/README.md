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

## What `two-tabs.spec.ts` covers

Tabs of one browser taking turns for the refresh cookie, with Chromium's own
Web Locks, cookies and aborts against the real backend. `http://web:5173`
isn't a secure context, so Chromium gives it no Web Locks; this spec reaches
the app through `e2e/tabs-proxy.ts` instead, an HTTPS proxy in the test's
own process at `https://localhost:<port>`. It makes a one-day self-signed
certificate with `openssl` when it starts, tells the backend the request
came over HTTPS (so the cookie is `Secure`, as in production), and can keep
an answer on the way after the server has acted on it, whole or all but its
body, or lose a request before it reaches the server. Each test has its own
proxy, port and browser context; the other specs don't use it and still run
on `http://web:5173`.

```sh
frontend/e2e/ci/run.sh two-tabs
```

1. The page is a secure context with Web Locks, and the cookie is `Secure`.
   Every tab the spec opens checks the first two, so no test passes without
   real locks.
2. One person refreshing in two tabs at once: the second waits for the lock
   (the browser lists its request as pending) and both stay signed in.
3. Signed out in one tab: the other tab's session is over, and a new tab asks
   to sign in.
4. B signs in on another tab: A's tab signs out, and never shows B.
5. A new tab shows whoever the server confirms, never the person remembered.
6. to 9. A refresh, a sign-out or a sign-in the server acted on but whose
   answer never comes, and a refresh whose headers came but whose body never
   does: given up on after 4 s, and B's sign-in on another tab goes then,
   when the lock is let go, not at the 5 s when it would stop waiting. A late
   answer can't replace B's cookie, which the backend confirms is B's.
10. A new tab whose check is lost on the way says so, shows nobody, and shows
    the person the server confirms when tried again.

### How the proxy and the spec work

The code has no comments (see `AGENTS.md`), so what it relies on is here.

- **Where the app is.** The proxy forwards to the Playwright `baseURL`
  (`E2E_BASE_URL`), the same app the other specs use, and passes Vite's
  websocket through for live reload. Each request gets a connection of its
  own (`agent: false`): Vite can close a kept-alive connection just as the
  proxy reuses it, and Chromium, after retrying, gives up on the page.
- **Its own origin per test.** The proxy listens on a free port, so each test
  has its own origin, and with it its own storage and Web Locks; the tabs of
  one test share one browser context, as tabs of one browser do.
- **`next(call, plan)`** applies to the next request to `call` (method and
  path, e.g. `POST /api/auth/refresh`):
  - `hold`: the server answers, the proxy keeps the whole answer until
    `release()`.
  - `headers`: the headers (with the cookie they set) and one byte of the body
    go through; the rest waits for `release()`.
  - `lose`: the request never reaches the server. Test 10 uses it so the
    cookie is never turned, and trying again can still use it.
  - `arrived` resolves once the answer is being kept, or the request lost.
    `close()`, after every test, lets everything kept go and closes every
    connection.
- **`events`** lists `<call>#<n> arrived|answered|cancelled` in the order the
  proxy saw them; `cancelled` means the browser gave up before the answer was
  complete. `millisecondsBetween(a, b)` is how long after `a` the proxy noted
  `b`.
- **Given up on, then sent.** Tests 6 to 9 check that B's sign-in reached the
  proxy within a few hundred milliseconds of A's request being cancelled:
  the lock was let go when A was given up on (4 s), not at the 5 s when B
  stops waiting for its turn (`TURN_PATIENCE_MS`). The two come over
  different connections and can be noted a little out of order, hence the
  window rather than a strict order.
- **`ownerOf(token)`** asks the backend directly whose session a refresh
  cookie belongs to. It uses the token up, so it's for the end of a test.
- **Names ever shown.** Every tab watches its own page from before its first
  paint and records each account name that appears, so a test can say a tab
  never showed someone, not just that it doesn't now.
- **Signed out elsewhere.** After another tab signs out, a tab's access token
  still works until it expires; test 3 checks its refresh fails and that a
  reload asks to sign in.
- **Test 5** signs the committee account in by a direct request and puts that
  cookie in the browser, while the tabs still remember the researcher.

## Known backend limits the tests work around

- A plan sent back on its first submission can't be submitted again. The
  "sent back" test checks that the app says so; update it when the backend
  allows resubmitting.
