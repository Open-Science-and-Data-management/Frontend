# Export contract fixtures

What the app exports for a plan, in each standard, kept as files so the
backend can produce the same documents for GakuNin RDM (see the RDM deposit
design). The frontend's mappers are the source of truth:
`src/schemas/rda/mapper.ts` (RDA DMP Common Standard 1.3) and
`src/schemas/madmp/mapper.ts` (GCWG-RDA maDMP v3.0), called through
`buildExport` in `src/api/exportDmp.ts`.

## Layout

One folder per case:

| File              | What it holds                                                                                                                                                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `input.json`      | The plan as the server reports it: `dmp_id`, `plan_mode`, `status`, `project_name`, the record's dates and versions (with the approver), and the `snapshot` of the version in force. `description` says what the case is for. |
| `rda-1.3.json`    | The RDA DMP Common Standard 1.3 document, exactly as exported.                                                                                                                                                                |
| `madmp-v3.0.json` | The GCWG-RDA maDMP v3.0 document, exactly as exported.                                                                                                                                                                        |

A plan the app refuses to export has `{ "refused": "<reason>" }` instead of a
document. Every other expected file validates against the vendored schema of
its standard (`src/schemas/rda/vendor/`, `src/schemas/madmp/vendor/`).

## Cases

| Case                        | Covers                                                                                          |
| --------------------------- | ----------------------------------------------------------------------------------------------- |
| `orcid-contact`             | The contact has an ORCID iD; another contributor has only an email.                             |
| `no-orcid`                  | Nobody has an ORCID iD; one contributor has no email either.                                    |
| `no-contact`                | Nobody is the contact: refused.                                                                 |
| `independent`               | Finalized by its author; no committee approval applies.                                         |
| `closed-output`             | A closed output with personal and sensitive data.                                               |
| `thai-text`                 | Thai title, description, names and keywords.                                                    |
| `contributor-without-id`    | A contributor with no `contributor_id`.                                                         |
| `approved-without-approver` | Approved before approvers were recorded.                                                        |
| `special-characters`        | A plan id with `/`, contributor ids with `/`, `:` and Thai letters, percent-encoded in the URN. |

Tasks and their evidence aren't part of these documents; they will have
fixtures of their own with `tasks.json`.

## Checking and updating

`src/api/exportContract.test.ts` exports every case and compares the result
with its files exactly, with the clock frozen at `2027-01-01T00:00:00Z`.

When the mappers change on purpose, rewrite the expected files and review the
diff before committing it:

```sh
UPDATE_EXPORT_CONTRACT=1 npx vitest run src/api/exportContract.test.ts
git diff contracts/export
```

A backend copy of these fixtures should name the frontend commit it came
from.
