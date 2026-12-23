# GakuNin RDM sync

A plan in force is copied to the institution's GakuNin RDM. The backend does
it on its own: whenever the version in force changes
([Approve a version](./dmps.md#approve-a-version),
[Finalize a plan](./dmps.md#finalize-a-plan),
[Save minor edits](./dmps.md#save-minor-edits)) it queues the plan, and a
worker sends it, retrying with a growing wait when GakuNin RDM can't be
reached. **The frontend never starts a sync.** These endpoints show where the
plan is, and let someone send a plan again once the backend has given up.

One plan has one sync record. Queuing a plan that is already waiting sends
only the latest version, once.

The backend's own description is `docs/api/rdm.md` and its spec
`docs/specs/SPEC-rdm-sync.md` (ADR-0032), in the backend repository. Where
the spec and the backend's code disagree, this page follows the code; see
[Open items](#open-items).

## Endpoints

| | |
| --- | --- |
| [Retrieve the sync status](#retrieve-the-sync-status) | `GET /v1/dmps/:dmp_id/rdm` |
| [Send a plan again](#send-a-plan-again) | `POST /v1/dmps/:dmp_id/rdm/sync` |

## Rules that hold for both endpoints

- **Who may call.** Whoever may [retrieve the plan](./dmps.md#retrieve-a-plan),
  by the same rule:
  - `researcher`: the plan's author. Another researcher's plan answers
    `404 dmp_not_found`.
  - `committee`, `chief`: any **institutional** plan. An independent plan
    answers `403 plan_not_reviewable`.
  - `admin`: `403 permission_denied`, as on every plan endpoint.

  So anyone who can see the status can also send the plan again.
- **A plan is sent only while it is in force.** Before it has a version in
  force, its status is `not_queued` and sending it again answers
  `409 plan_not_in_force`.
- **Sent means the server said so.** Only `status: "synced"` means the plan
  reached GakuNin RDM. Nothing else, `rdm_url` included, says it did: a plan
  sent once and queued again keeps its earlier `rdm_url`.
- **A failure is told to the author.** When the backend gives up, the plan's
  author gets a notification of type `rdm_sync_failed`, linking to the plan
  (`/dmps/:dmp_id`).

## The sync status object

```json
{
  "object": "rdm_sync",
  "dmp_id": "0193-plan",
  "status": "synced",
  "version_number": 2,
  "synced_version": 2,
  "attempts": 1,
  "max_attempts": 6,
  "next_attempt_at": null,
  "last_error": null,
  "rdm_url": "https://rdm.example/abcde/",
  "synced_at": "2026-12-15T08:00:00.000Z",
  "worker_enabled": true
}
```

A plan never queued:

```json
{
  "object": "rdm_sync",
  "dmp_id": "0193-plan",
  "status": "not_queued",
  "version_number": null,
  "synced_version": null,
  "attempts": 0,
  "max_attempts": 6,
  "next_attempt_at": null,
  "last_error": null,
  "rdm_url": null,
  "synced_at": null,
  "worker_enabled": true
}
```

### Attributes

- `object` (string, value is `"rdm_sync"`)
  The object's type.
- `dmp_id` (string, required)
  The plan.
- `status` (enum, required)
  Possible enum values:
  - `not_queued`: never queued, so the plan has never had a version in force
    since this feature arrived.
  - `queued`: waiting to be sent. With `last_error` set it has failed before
    and waits for its next try.
  - `sending`: being sent now.
  - `synced`: `synced_version` is in GakuNin RDM.
  - `failed`: the backend has stopped trying, after `max_attempts` tries or
    an error that trying again won't fix (a wrong token, for example).
- `version_number` (integer, nullable)
  The version queued or sent last. `null` when `not_queued`.
- `synced_version` (integer, nullable)
  The version that reached GakuNin RDM, if any. A `version_number` above it
  means a newer version hasn't reached it yet.
- `attempts` (integer, required)
  Tries so far for the version queued. `0` once queued again.
- `max_attempts` (integer, required)
  Tries before the backend gives up (`rdm.maxAttempts`, 6 by default).
- `next_attempt_at` (date-time, nullable)
  When it is tried next. Set only while `queued`; `null` while `sending`
  and in every other status.
- `last_error` (string, nullable)
  What went wrong last, as the backend recorded it, e.g.
  `"GRDM 503: Service Unavailable"`. Free text for people, not a code.
- `rdm_url` (string, nullable)
  The plan's project in GakuNin RDM, once it has one.
- `synced_at` (date-time, nullable)
  When `synced_version` was sent.
- `worker_enabled` (boolean, required)
  `false` when sending is switched off on the server (`rdm.enabled`). Plans
  are still queued, and are sent once it is switched back on.

### Retrieve the sync status

`GET /v1/dmps/:dmp_id/rdm`

Returns where the plan is. The plan's status page and the committee's review
page call it when they open, and again every 12 seconds while it is `queued`
or `sending`.

**Who can call:** `researcher`, the plan's author; `committee`, `chief`, for
an institutional plan

**Frontend today:** `getRdmSync(dmpId)` in
[`rdmApi.ts`](../../src/api/rdmApi.ts), checked against
[`rdmSyncSchema`](../../src/schemas/rdm/rdm-sync.schema.ts). An `rdm_url`
that isn't an `http` or `https` link is dropped, so the page never opens it.
Any error is passed on, and the panel says it couldn't check, with a
**Try again** button.

**Request**

```bash
curl https://api.example.ac.th/v1/dmps/0193-plan/rdm \
  -H "Authorization: Bearer <access_token>"
```

**Response**

The [sync status](#the-sync-status-object). A plan not in force gets `200`
with `"status": "not_queued"`, not an error.

**Parameters** none.

**Returns** the [sync status](#the-sync-status-object).

**Error codes**

| HTTP status code | Code | Description |
| --- | --- | --- |
| 403 | `permission_denied` | `admin`. |
| 403 | `plan_not_reviewable` | A reviewer asked about an independent plan. |
| 404 | `dmp_not_found` | No plan with that id for this caller, including a plan the caller may not read. |

### Send a plan again

`POST /v1/dmps/:dmp_id/rdm/sync`

Queues the version in force again, starting its tries from `0`, and returns
the new status: `queued`, `attempts: 0`, `next_attempt_at` now and
`last_error` cleared. `synced_version`, `rdm_url` and `synced_at` keep what
the last successful send left. The panel offers it only when the
status is `failed`.

**Who can call:** `researcher`, the plan's author; `committee`, `chief`, for
an institutional plan

**Frontend today:** `requestRdmSync(dmpId)` in
[`rdmApi.ts`](../../src/api/rdmApi.ts). A `409` with code
`plan_not_in_force`, and only that, comes back as `NOTHING_TO_SEND`, and the
panel says there is nothing to send yet. A `403 plan_not_reviewable` makes
the panel say the person can't send this plan, and the button goes. Any
other error is shown with the button left in place.

**Request**

```bash
curl -X POST https://api.example.ac.th/v1/dmps/0193-plan/rdm/sync \
  -H "Authorization: Bearer <access_token>"
```

**Response** `202 Accepted`

```json
{
  "object": "rdm_sync",
  "dmp_id": "0193-plan",
  "status": "queued",
  "version_number": 2,
  "synced_version": 1,
  "attempts": 0,
  "max_attempts": 6,
  "next_attempt_at": "2026-12-15T08:10:00.000Z",
  "last_error": null,
  "rdm_url": "https://rdm.example/abcde/",
  "synced_at": "2026-12-14T08:00:00.000Z",
  "worker_enabled": true
}
```

**Parameters** none, and no body.

**Returns** the [sync status](#the-sync-status-object), queued.

**Error codes**

| HTTP status code | Code | Description |
| --- | --- | --- |
| 403 | `permission_denied` | `admin`. |
| 403 | `plan_not_reviewable` | A reviewer asked about an independent plan. |
| 404 | `dmp_not_found` | No plan with that id for this caller. |
| 409 | `plan_not_in_force` | The plan has no version in force. |

## How the frontend shows it

`RdmSyncPanel` ([`RdmSyncPanel.tsx`](../../src/components/dmp/RdmSyncPanel.tsx))
sits on the researcher's Status page, under the export panel, and on the
committee's Review page. Every line is in Thai and English
([`rdm.ts`](../../src/i18n/messages/rdm.ts)).

| Status | The panel says |
| --- | --- |
| `not_queued` | Nothing to send yet; the plan goes to GakuNin RDM once a version of it is in force. |
| `queued` | Waiting to send version `version_number`. After a failed try: tried `attempts` of `max_attempts` times, trying again at `next_attempt_at`, and the `last_error` as it came. |
| `sending` | Sending version `version_number`. |
| `synced` | Version `synced_version` is in GakuNin RDM, sent on `synced_at`, with **Open in GakuNin RDM** (`rdm_url`, a new tab, `rel="noopener noreferrer"`). If `version_number` is newer, it says that version waits to be sent. |
| `failed` | It couldn't send the plan, the `last_error` as it came, and **Send again** for the people who may send it. |

With `worker_enabled: false`, a `queued` or `sending` plan also says sending
is switched off and the plan waits in the queue. The panel checks again
every 12 seconds while the plan is `queued` or `sending`, and stops at
`synced` or `failed`, or when the page is left. An answer that arrives after
the person has signed out, or for a plan no longer on screen, is dropped.

The **Send again** button is rendered only for `researcher`, `committee` and
`chief`, not hidden with CSS. `last_error` is shown word for word: the app
doesn't guess what it means.

The `rdm_sync_failed` notification is titled in the app's own words
("Couldn't send a plan to GakuNin RDM"), with the backend's error as its
detail, because the backend writes its title in Thai only. Opening it goes to
the plan's Status page.

## Open items

| Item | Interim behaviour |
| --- | --- |
| **The spec and the code differ.** The spec lists `409 plan_not_in_force` for both endpoints; the code answers it only when sending again, and the status endpoint answers `not_queued`. The spec names the owner, committee and chief as who may send again; the code allows whoever may see the plan, which is the same people, and answers `403 plan_not_reviewable` for an independent plan, which the spec doesn't list. | This page and the frontend follow the code and the backend's `docs/api/rdm.md`. |
| **The real GakuNin RDM hasn't been reached yet.** The backend's adapter follows the standard OSF API v2 and WaterButler, and sends through a mock until the institution's instance and token are ready. Its open questions (endpoints, token, file format, project owner) are in the backend spec. | The frontend only shows what the backend reports. |
| **`last_error` is free text.** There is no error code to word it in the app's own language. | Shown word for word, under a plain "couldn't send" line in both languages. |
