import { describe, expect, it } from "vitest";
import { buildExport, type ExportFormat } from "@/api/exportDmp";
import type { DmpRecord } from "@/store/dmpStore";
import type { DmpDraft } from "@/types/dmp";
import type { Contributor } from "@/types/contributor";
import { contributorUrn } from "@/schemas/shared/contributor-urn";

const RFC_8141_URN =
  /^urn:[a-z0-9][a-z0-9-]{0,30}[a-z0-9]:(?:[a-z0-9\-._~!$&'()*+,;=:@/]|%[0-9a-f]{2})+$/i;

const PLAN_ID = "0193b6f2-7c1e-7a4d-9b2f-3e5d8c1a2b40";
const OTHER_PLAN_ID = "0193b6f2-0000-7a4d-9b2f-000000000001";
const UUID = "6f1c2a4e-8b3d-4c1a-9e2f-1a2b3c4d5e6f";

const aran = (over: Partial<Contributor> = {}): Contributor => ({
  contributor_id: UUID,
  name: "Aran",
  surname: "Suwannachot",
  role: "Principal Investigator",
  email: "aran@example.edu",
  is_contact: true,
  ...over,
});

const mali = (over: Partial<Contributor> = {}): Contributor => ({
  contributor_id: "c1",
  name: "Mali",
  surname: "Chaiyasit",
  role: "Data steward",
  email: "mali@example.edu",
  is_contact: false,
  ...over,
});

const plan = (contributor: Contributor[]): DmpDraft => ({
  project_id: "proj-1",
  title: "Rice Genomics DMP",
  description: "Sequencing of local cultivars.",
  language: "eng",
  begin_date: new Date("2026-01-01T00:00:00.000Z"),
  end_date: new Date("2026-12-31T00:00:00.000Z"),
  ethical_issues_exist: false,
  contributor,
  cost: [],
  dataset: [
    {
      dataset_id: "ds-1",
      type: "raw",
      title: "Sequence reads",
      status: "planned",
      access: "shared",
      personal_data: "no",
      sensitive_data: "no",
      protection_level: "Protected A",
      security_classification_level: "restricted",
      keyword: ["rice"],
      domain: "life_sciences",
      domain_metadata: { organism: "Oryza sativa" },
      preservation: { doi_requested: false },
      distribution: [],
      schema_fields: [],
    },
  ],
  schema_version: "v3.0",
});

const approvedRecord = (dmpId: string, draft: DmpDraft): DmpRecord => ({
  dmp_id: dmpId,
  title: "Rice Genomics DMP",
  description: "",
  status: "approved",
  created_at: new Date("2026-01-05T00:00:00.000Z"),
  updated_at: new Date("2026-01-08T00:00:00.000Z"),
  tasks_generated: false,
  draft,
  versions: [
    {
      number: 1,
      status: "approved",
      edit_type: "major",
      changes: [],
      snapshot: draft,
      created_at: new Date("2026-01-07T00:00:00.000Z"),
      decided_at: new Date("2026-01-08T00:00:00.000Z"),
      approver: {
        user_id: "user-2",
        name: "Prof. Kittipong Wong",
        position: "Committee chair",
        mbox: "kittipong@example.edu",
      },
      minor_edits: [],
    },
  ],
  active_version: 1,
});

const exported = (
  format: ExportFormat,
  contributor: Contributor[],
  dmpId = PLAN_ID,
) => {
  const draft = plan(contributor);
  return buildExport(format, {
    draft,
    status: "approved",
    record: approvedRecord(dmpId, draft),
    dmpId,
    planMode: "institutional",
  });
};

type Person = {
  mbox?: string;
  contact_id?: { identifier: string; type: string };
  contributor_id?: { identifier: string; type: string };
};

const doc = (
  format: ExportFormat,
  contributor: Contributor[],
  dmpId?: string,
) => {
  const result = exported(format, contributor, dmpId);
  if (!result.ok) throw new Error(result.reason);
  return JSON.parse(result.json).dmp as {
    contact: Person;
    contributor: Person[];
    approval?: Record<string, unknown>;
  };
};

const urn = (dmpId: string, contributorId: string) =>
  `urn:thai-dmp:dmp:${dmpId}:contributor:${contributorId}`;

const FORMATS: ExportFormat[] = ["rda", "madmp"];

describe.each(FORMATS)("identifiers in the %s export", (format) => {
  it("names a contributor with a UUID by the plan and that UUID", () => {
    const contact = doc(format, [aran(), mali()]).contact;
    expect(contact.contact_id?.identifier).toBe(urn(PLAN_ID, UUID));
    expect(contact.contact_id?.type).toBe("other");
  });

  it("names a contributor with an older short id by the plan and that id", () => {
    const [, second] = doc(format, [aran(), mali()]).contributor;
    expect(second.contributor_id?.identifier).toBe(urn(PLAN_ID, "c1"));
    expect(second.contributor_id?.type).toBe("other");
  });

  it("gives the same contributor id in two plans two identifiers", () => {
    const here = doc(format, [aran(), mali()], PLAN_ID).contributor[1];
    const there = doc(format, [aran(), mali()], OTHER_PLAN_ID).contributor[1];
    expect(here.contributor_id?.identifier).not.toBe(
      there.contributor_id?.identifier,
    );
  });

  it("keeps an ORCID iD as the identifier when there is one", () => {
    const contact = doc(format, [
      aran({ orcid: "0000-0002-1825-0097" }),
    ]).contact;
    expect(contact.contact_id).toMatchObject({
      identifier: "0000-0002-1825-0097",
      type: "orcid",
    });
  });

  it("makes identifiers that are valid URNs, even from ids with odd characters", () => {
    const people = doc(format, [
      aran({ contributor_id: "a b:c/d#e?f" }),
      mali(),
    ]);
    const ids = [
      people.contact.contact_id?.identifier,
      ...people.contributor.map((c) => c.contributor_id?.identifier),
    ];
    for (const id of ids) expect(id).toMatch(RFC_8141_URN);
    expect(people.contact.contact_id?.identifier).toBe(
      urn(PLAN_ID, "a%20b%3Ac%2Fd%23e%3Ff"),
    );
  });

  it("puts no email in any identifier", () => {
    const people = doc(format, [aran(), mali()]);
    const ids = [
      people.contact.contact_id?.identifier,
      ...people.contributor.map((c) => c.contributor_id?.identifier),
    ];
    for (const id of ids) expect(id).not.toContain("@");
  });

  it("sends no contributor's email, the contact's included", () => {
    for (const person of doc(format, [aran(), mali()]).contributor)
      expect(person).not.toHaveProperty("mbox");
  });

  it("keeps the contact's email, which the standard requires", () => {
    expect(doc(format, [aran(), mali()]).contact.mbox).toBe("aran@example.edu");
  });

  it("refuses a plan with a contributor who has no id, and names them", () => {
    const result = exported(format, [
      aran(),
      mali({ contributor_id: undefined }),
    ]);
    expect(result).toEqual({
      ok: false,
      reason: "export.contributorWithoutId",
      vars: { names: "Mali Chaiyasit" },
    });
  });

  it("refuses a blank id the same way, rather than inventing one", () => {
    const result = exported(format, [aran({ contributor_id: "  " }), mali()]);
    expect(result).toMatchObject({
      ok: false,
      reason: "export.contributorWithoutId",
      vars: { names: "Aran Suwannachot" },
    });
  });
});

describe("the maDMP approval block", () => {
  it("names the approver and their position but not their email", () => {
    const approval = doc("madmp", [aran(), mali()]).approval;
    expect(approval).toMatchObject({
      status: "approved",
      by_name: "Prof. Kittipong Wong",
      by_position: "Committee chair",
    });
    expect(approval).not.toHaveProperty("by_mbox");
    expect(JSON.stringify(approval)).not.toContain("kittipong@example.edu");
  });
});

describe("how a plan and contributor id are written into the URN", () => {
  it.each([
    ["10.1234/dmp-1", "c1", "urn:thai-dmp:dmp:10.1234%2Fdmp-1:contributor:c1"],
    ["dmp:1", "a/b", "urn:thai-dmp:dmp:dmp%3A1:contributor:a%2Fb"],
    ["dmp 1?x#y", "c@2", "urn:thai-dmp:dmp:dmp%201%3Fx%23y:contributor:c%402"],
    [
      "dmp-1",
      "ผู้ร่วม",
      "urn:thai-dmp:dmp:dmp-1:contributor:%E0%B8%9C%E0%B8%B9%E0%B9%89%E0%B8%A3%E0%B9%88%E0%B8%A7%E0%B8%A1",
    ],
    [PLAN_ID, UUID, `urn:thai-dmp:dmp:${PLAN_ID}:contributor:${UUID}`],
  ])("plan %s, contributor %s", (dmpId, contributorId, expected) => {
    expect(contributorUrn(dmpId, contributorId)).toBe(expected);
    expect(expected).toMatch(RFC_8141_URN);
  });

  it.each(FORMATS)(
    "is what the %s export writes for a plan id with a slash",
    (format) => {
      const people = doc(format, [aran(), mali()], "10.1234/dmp-1");
      expect(people.contact.contact_id?.identifier).toBe(
        "urn:thai-dmp:dmp:10.1234%2Fdmp-1:contributor:6f1c2a4e-8b3d-4c1a-9e2f-1a2b3c4d5e6f",
      );
      expect(people.contributor[1].contributor_id?.identifier).toBe(
        "urn:thai-dmp:dmp:10.1234%2Fdmp-1:contributor:c1",
      );
    },
  );
});
