# DCC checklist

A researcher's answers to the DCC Checklist v4: 33 questions in 8 sections
that help them decide how a plan handles collection, documentation, ethics,
storage, preservation, sharing and responsibilities. Each question offers
ready-made options with pros and cons. Some options write a value into the
plan draft, but that happens in the browser through
[Update a draft](./dmps.md#update-a-draft). **These endpoints only store the
answers.** They never touch the draft.

One plan has one record of answers, one answer per question. A question with
no answer is `unanswered` and has no row.

## The registry

The questions and their options are a registry the frontend owns:
[`src/config/dcc/`](../../src/config/dcc/index.ts) (`DCC_CHECKLIST`, one file
per section under `sections/`). The backend **ports** it, the way it ports the
field policy (ADR-0027), and uses the port to validate `item_id` and
`option_ids`. Only ids matter to the backend. Labels, pros, cons, `writes` and
`matches` stay in the frontend.

`checklist_version` is `"dcc-v4"`. Never remove or rename an id inside
`dcc-v4`; a change to the ids is a new version.

| Section | Items | Kind | Option ids |
| --- | --- | --- | --- |
| 1 Administrative Data | `1.1`, `1.2` | `confirm` | none |
| 1 Administrative Data | `1.3` | `choice` | `a` `b` `c` `d` |
| 2 Data Collection | `2.1` | `choice` | `a` `b` `c` `d` |
| 2 Data Collection | `2.2` | `multi` | `a` `b` `c` `d` |
| 2 Data Collection | `2.3`, `2.4` | `choice` | `a` `b` `c` |
| 2 Data Collection | `2.5` | `multi` | `a` `b` `c` `d` |
| 3 Documentation and Metadata | `3.1` | `multi` | `a` `b` `c` `d` |
| 3 Documentation and Metadata | `3.2` | `choice` | `a` `b` `c` |
| 3 Documentation and Metadata | `3.3` | `choice` | `a` `b` `c` `d` |
| 4 Ethics and Legal Compliance | `4.1`, `4.2`, `4.3`, `4.4` | `choice` | `a` `b` `c` `d` |
| 5 Storage and Backup | `5.1`, `5.2`, `5.4` | `choice` | `a` `b` `c` `d` |
| 5 Storage and Backup | `5.3` | `multi` | `a` `b` `c` `d` |
| 6 Selection and Preservation | `6.1`, `6.3`, `6.4`, `6.5` | `choice` | `a` `b` `c` `d` |
| 6 Selection and Preservation | `6.2` | `multi` | `a` `b` `c` `d` |
| 7 Data Sharing | `7.1` | `choice` | `a` `b` `c` |
| 7 Data Sharing | `7.2`, `7.3` | `choice` | `a` `b` `c` `d` |
| 7 Data Sharing | `7.4`, `7.5` | `multi` | `a` `b` `c` `d` |
| 8 Responsibilities and Resources | `8.1`, `8.2`, `8.3`, `8.4` | `choice` | `a` `b` `c` `d` |

That is 33 items, ids `1.1` to `8.4`. The table is a summary and the registry
is the source. A `choice` item takes one option, a `multi` item takes one or
more, a `confirm` item takes none (the researcher confirms the value already in
the draft).

## Endpoints

| | |
| --- | --- |
| [Retrieve the checklist answers](#retrieve-the-checklist-answers) | `GET /v1/dmps/:dmp_id/dcc` |
| [Save an answer](#save-an-answer) | `PUT /v1/dmps/:dmp_id/dcc/:item_id` |
| [Clear an answer](#clear-an-answer) | `DELETE /v1/dmps/:dmp_id/dcc/:item_id` |
| [Suggest DCC options](./ai.md#suggest-dcc-options) | `POST /v1/dmps/:dmp_id/ai/dcc-options` |

## Rules that hold for every DCC endpoint

- **Never answer `404 not_found_error`.** The frontend reads exactly that
  status and code (`404` plus `not_found_error`) as "this route doesn't exist
  yet" and falls back to the browser. A missing plan is `404 dmp_not_found`. A
  missing answer is not an error at all. Any other `404` code, or a `403`, is
  shown to the researcher as "can't open the checklist" and does **not** fall
  back.
- **Answers live apart from the draft.** `dmps.draft` has its keys locked by a
  database constraint (ADR-0031), so answers go in their own table (for
  example `dmp_dcc_answers`, keyed by `dmp_id` and `item_id`). Nothing about
  DCC is added to the draft.
- **Validate against the ported registry and the stored suggestions.** An
  `option_ids` entry is valid when it is an option of that item in the
  registry, or one of the `options` of the plan's stored suggestion for that
  item (see [Suggest DCC options](./ai.md#suggest-dcc-options); only items
  without writes can have them). An unknown `item_id`, any other
  `option_ids` entry, or an `option_ids` count that doesn't fit the item's
  kind answers `400 field_invalid` with `param` (`item_id` or `option_ids`).
  An answer stays valid if a later AI run replaces the suggestion it chose
  from; the check applies when it is saved.
- **Who may call.**
  - The plan's author reads and writes.
  - `committee` and `chief` read, only when the plan is `institutional` and
    has a version `pending` or already decided (it is in the review queue, or
    was). They never write.
  - Everyone else: another researcher gets `404 dmp_not_found`, so the plan's
    existence isn't confirmed. A reviewer asking about an institutional plan
    that hasn't been submitted gets the same `404 dmp_not_found`, and one
    asking about an independent plan gets `403 plan_not_reviewable`, as on
    [Retrieve a plan](./dmps.md#retrieve-a-plan). `admin` gets `403`, as on
    every plan endpoint.
- **No AI quota.** GET, PUT and DELETE are plain reads and writes and cost no
  tokens. Only [Suggest DCC options](./ai.md#suggest-dcc-options) is charged.
- **No snapshot.** Answers aren't copied into a version when a plan is
  submitted. A reviewer sees the current answers, which may be newer than the
  version in front of them (see [Open items](#open-items)).

## The DCC record object

```json
{
  "object": "dcc_record",
  "dmp_id": "dmp-soil",
  "checklist_version": "dcc-v4",
  "answers": [
    {
      "item_id": "7.2",
      "status": "answered",
      "option_ids": ["b"],
      "answered_by": "user-1",
      "answered_at": "2026-12-13T09:20:00Z"
    },
    {
      "item_id": "2.5",
      "status": "answered",
      "option_ids": [],
      "other_text": "Quality checks are done by the partner lab.",
      "answered_by": "user-1",
      "answered_at": "2026-12-13T09:24:00Z"
    },
    {
      "item_id": "4.2",
      "status": "skipped",
      "option_ids": [],
      "answered_by": "user-1",
      "answered_at": "2026-12-13T09:25:00Z"
    }
  ],
  "suggestions": [
    {
      "item_id": "7.2",
      "recommended_option_id": "b",
      "quote": "Data will be shared under a CC BY licence after the embargo.",
      "section": "Data management > Sharing"
    }
  ]
}
```

### Attributes

- `object` (string, value is `"dcc_record"`)
  The object's type.
- `dmp_id` (string, required)
  The plan.
- `checklist_version` (string, required)
  Always `"dcc-v4"`.
- `answers` (array of objects, required)
  One entry per answered or skipped item, in any order. Empty when nothing is
  answered. Each entry is a `DccAnswer`
  ([`types.ts`](../../src/config/dcc/types.ts)):
  - `item_id` (string, required)
    A registry item id, e.g. `"7.2"`.
  - `status` (enum, required)
    Possible enum values:
    - `answered`
    - `skipped`: "not sure yet, skip for now".
  - `option_ids` (array of strings, required)
    The chosen options. Empty for a `confirm` item, for a `skipped` answer and
    for an "other" answer (`other_text` set).
  - `other_text` (string, optional)
    The researcher's own answer. Only with `status: "answered"` and empty
    `option_ids` (proposed). The frontend trims it and never sends it empty;
    at most 2000 characters (proposed).
  - `dataset_ids` (array of strings, optional)
    When an option writes to datasets and the researcher picked particular
    ones. Absent means all datasets. The ids aren't checked against the draft:
    a dataset may be deleted afterwards, and the frontend skips ids that no
    longer exist.
  - `answered_by` (string, required)
    The `user_id` who saved it. Set by the server from the access token.
  - `answered_at` (date-time, required)
    When it was last saved. Set by the server.
- `suggestions` (array of objects, optional)
  What the last [Suggest DCC options](./ai.md#suggest-dcc-options) run found,
  so a reload doesn't lose it. Absent or empty when it never ran. Each entry is
  a `DccSuggestion` (same file):
  - `item_id` (string, required)
  - `recommended_option_id` (string, optional)
    The option the proposal supports. The frontend marks it "AI suggests".
  - `quote` (string, optional)
    The sentence in the proposal it rests on.
  - `section` (string, optional)
    The proposal heading path the quote came from.
  - `options` (array of objects, optional)
    Options written for this plan. Each has `id`, `label`, `summary`, `pros`
    and `cons` as `{ "th", "en" }` text, like a registry option. Absent means
    the registry's options apply. Only items without writes carry them (never
    `4.1`, `4.2`, `4.4`, `6.3`, `6.4` or `7.1`); when present, the checklist
    page shows them in place of the registry's options. See
    [Suggest DCC options](./ai.md#suggest-dcc-options).

### Retrieve the checklist answers

`GET /v1/dmps/:dmp_id/dcc`

Returns every answer of the plan, and the last AI suggestions if there are
any. The checklist page calls it when it opens. The plan editor's side menu,
Review and submit, and the committee's review page call it for the answered
count.

**Who can call:** `researcher`, the plan's author; `committee`, `chief`, for an
institutional plan in the queue or decided

**Frontend today:** `dccApi.load(dmpId)` in
[`dccApi.ts`](../../src/api/dccApi.ts). It calls this endpoint and reads only
`answers` and `suggestions`. A `404` with code `not_found_error` means the
route doesn't exist yet, and the session settles on `localStorage` under
`dcc/<dmp_id>` (or on memory, when storage itself is unusable) and doesn't ask
again. Any other error is thrown and shown. When the call succeeds and
`localStorage` still holds answers for the plan from an earlier session, they
are moved up once; see [Migration](#migration-from-the-browser). In the
browser-only modes the record has no `object`, `dmp_id` or `checklist_version`,
and no `suggestions`.

**Request**

```bash
curl https://api.example.ac.th/v1/dmps/dmp-soil/dcc \
  -H "Authorization: Bearer <access_token>"
```

**Response**

The [DCC record](#the-dcc-record-object). A plan nobody has answered gets
`200` with `"answers": []`, not a `404`.

**Parameters** none.

**Returns** the [DCC record](#the-dcc-record-object).

**Error codes**

| HTTP status code | Code | Description |
| --- | --- | --- |
| 403 | `plan_not_reviewable` | A reviewer asked about an independent plan. (`admin` is also `403`.) |
| 404 | `dmp_not_found` | No plan with that id for this caller, including a plan the caller may not read. **Never `not_found_error`.** |

### Save an answer

`PUT /v1/dmps/:dmp_id/dcc/:item_id`

Saves the answer to one item, replacing any earlier one. It is idempotent: the
same body twice leaves the same record. The page calls it the moment the
researcher picks an option, skips, or types an "other" answer, so there is no
separate save step.

**Who can call:** `researcher`, the plan's author

**Frontend today:** `dccApi.save(dmpId, answer)`. In `server` mode it is this
`PUT`. In `local` and `memory` mode it replaces that item in the stored array.
The same call carries each answer of the one-time
[migration](#migration-from-the-browser).

**Request**

```bash
curl -X PUT https://api.example.ac.th/v1/dmps/dmp-soil/dcc/7.2 \
  -H "Authorization: Bearer <access_token>" \
  --json '{
    "item_id": "7.2",
    "status": "answered",
    "option_ids": ["b"],
    "answered_by": "user-1",
    "answered_at": "2026-12-13T09:20:00Z"
  }'
```

The body is a `DccAnswer`.

**Response**

```json
{
  "item_id": "7.2",
  "status": "answered",
  "option_ids": ["b"],
  "answered_by": "user-1",
  "answered_at": "2026-12-13T09:20:03Z"
}
```

**Parameters**

- `item_id` (string, **required**)
  In the path and in the body; they must match. A registry item id.
- `status` (enum, **required**)
  `answered` or `skipped`.
- `option_ids` (array of strings, **required**)
  Every id must be an option of the item, with no duplicates: a registry
  option, or one of the `options` in the plan's stored suggestion for that
  item (items without writes only). Send `[]`
  rather than leaving it out. The frontend sends one id for a `choice` pick,
  one or more for a `multi` pick, and `[]` for confirm, "other" and skip. The
  count per kind (a `choice` item takes at most one, a `confirm` item none) is
  proposed.
- `other_text` (string, optional)
  Only with `status: "answered"` and `option_ids: []` (proposed).
- `dataset_ids` (array of strings, optional)
  Only with a non-empty `option_ids` (proposed).
- `answered_by`, `answered_at` (optional)
  The frontend sends them. The server should ignore them, set both from the
  access token and its clock, and return them (proposed).

**Returns** the saved `DccAnswer` as stored.

**Error codes**

| HTTP status code | Code | Description |
| --- | --- | --- |
| 400 | `field_invalid` | `item_id` isn't in the registry, or `option_ids` has a duplicate or an id that is neither a registry option of the item nor an option of the plan's stored suggestion for it. `param` names it: `item_id` or `option_ids`. Also proposed: an `item_id` that doesn't match the body, a wrong count for the kind, or `other_text` / `dataset_ids` used with the wrong `status` or `option_ids`, with `param` `item_id`, `option_ids`, `other_text` or `dataset_ids`. |
| 403 | `not_a_researcher` | The caller is a reviewer. (`admin` is also `403`.) |
| 404 | `dmp_not_found` | No plan of the caller's with that id. **Never `not_found_error`.** |
| 409 | `plan_not_editable` (provisional) | The plan is waiting on a decision (`status: pending`), so its answers are read-only. See [Open items](#open-items) for this code. |

A plan with status `draft` or `approved` accepts a `PUT`. A plan in force can
be answered because answers aren't part of any version.

### Clear an answer

`DELETE /v1/dmps/:dmp_id/dcc/:item_id`

Returns the item to unanswered by removing its answer. Clearing an item that
has no answer succeeds the same way, so a retry is safe (proposed).

**Who can call:** `researcher`, the plan's author

**Frontend today:** `dccApi.clear(dmpId, itemId)`. In `local` and `memory` mode
it filters the item out of the stored array, and with the last one gone the
`localStorage` key is removed.

**Request**

```bash
curl -X DELETE https://api.example.ac.th/v1/dmps/dmp-soil/dcc/7.2 \
  -H "Authorization: Bearer <access_token>"
```

**Response**

`204` with no body (proposed). The frontend reads nothing from it, so any `2xx` works.

**Parameters**

- `item_id` (string, **required**)
  In the path. A registry item id.

**Returns** nothing.

**Error codes**

| HTTP status code | Code | Description |
| --- | --- | --- |
| 400 | `field_invalid` | `item_id` isn't in the registry. `param` is `item_id`. |
| 403 | `not_a_researcher` | The caller is a reviewer. (`admin` is also `403`.) |
| 404 | `dmp_not_found` | No plan of the caller's with that id. **Never `not_found_error`.** |
| 409 | `plan_not_editable` (provisional) | As in Save an answer. |

## Migration from the browser

Before this API exists, answers sit in the researcher's browser. The first time
a session reaches a backend that has the route and finds answers still in
`localStorage` for that plan, the frontend sends each one the server doesn't
already have with [Save an answer](#save-an-answer), then removes the local
copy. What the backend should expect:

- It happens once per plan per session, even with two tabs open. Answers that
  fail stay local and are retried on the next load.
- The server's answer always wins: an item that already has a server answer is
  never sent.
- Each answer arrives as an ordinary `PUT`. The backend needs no special
  endpoint. A `409 plan_not_editable` (provisional) simply leaves that answer local.

## Open items

| Item | Interim behaviour |
| --- | --- |
| **The `409` code for a plan that can't be edited.** The brief was to reuse the draft endpoint's code, but [Update a draft](./dmps.md#update-a-draft) lists only `draft_conflict` (a stale revision) and says nothing about a `pending` plan. This page names `plan_not_editable`; the backend should settle one code for both endpoints. | The frontend doesn't read the code. It checks the plan's status first and shows the page read-only while `pending`. |
| **Snapshot the answers into a version on submit?** The committee would then see the answers that match the version they decide on. | No snapshot. A reviewer sees the current answers, which the researcher may change after submitting. |
| **Show the answers in an export?** | They aren't in the maDMP or RDA export. |
| **Add `dataset.data_quality_assurance` to the field policy** (and to the backend's port) so item `2.5` can write to the plan. | Item `2.5` records the answer and writes nothing. |
| **Expert review of the options' wording.** Every option's text, in both languages, is a draft waiting on an RDM specialist. | Ids are stable; wording may change without a new `checklist_version`. |
| **Keep the original `answered_at` and `answered_by` when migrating.** | The server stamps its own, so a migrated answer shows the migration time. |
| **`204` for Clear an answer.** Proposed by the frontend. | The frontend doesn't read the DELETE body; any 2xx works. |
| **Clearing an unanswered item succeeds.** Proposed by the frontend. | The page only offers Clear on an answered item, so it never relies on this. A retry after a dropped response would. |
| **The server sets `answered_by` and `answered_at` and ignores the client's.** Proposed by the frontend. | The frontend sends both and does not display or depend on them; it works either way. |
| **`other_text` at most 2000 characters.** Proposed by the frontend. | The input stops at 2000 characters; the store trims and refuses an empty value. |
| **Stricter `PUT` validation** beyond unknown `item_id` and `option_ids`: body and path `item_id` must match, option count per kind, `other_text` only with `answered` and empty `option_ids`, `dataset_ids` only with non-empty `option_ids`. Proposed by the frontend. | Every payload `src/store/dccStore.ts` sends meets these rules, but nothing enforces them in the browser. |
| **`409 no_proposal_on_file` on Suggest DCC options.** Proposed by the frontend; the code is borrowed from Suggest changes. | The frontend has no code-specific handling. `dccApi.suggest` lets the error throw and the page reports it through its general AI error path (`reportAiError`). |
| **DCC evidence from [Analyze a proposal](./ai.md#analyze-a-proposal).** Proposed by the frontend: `done` carries `dcc` (`checklist_version`, `source`, `in_draft`, `suggestions`) and `provenance`, each claim with a quote from the proposal, so an item can show where its answer came from. The shape, the identity of the analysis, the file hash and the draft revision it wrote are questions for the backend. | The backend's `done` carries only `dmp_id`, `entry_id` and `usage`, so nothing is shown. When the fields come, `readProposalAnalysis` drops anything out of shape, keeps the rest for the session only, and never saves it as an answer. No card shows it yet. |
