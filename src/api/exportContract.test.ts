import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import Ajv from "ajv";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import madmpStandard from "@/schemas/madmp/vendor/GCWG-RDA-maDMP-schema_v3.0.json";
import rdaStandard from "@/schemas/rda/vendor/RDA-DMP-Common-Standard_v1.3.json";
import { buildExport, type ExportFormat } from "@/api/exportDmp";
import type { DmpRecord, PlanVersion } from "@/store/dmpStore";
import type { DmpDraft } from "@/types/dmp";
import type { PlanMode } from "@/types/project";

const CASES_DIR = path.resolve(process.cwd(), "contracts/export");
const UPDATE = process.env.UPDATE_EXPORT_CONTRACT === "1";
const FROZEN_NOW = new Date("2027-01-01T00:00:00.000Z");

const OUTPUTS: Record<ExportFormat, string> = {
  rda: "rda-1.3.json",
  madmp: "madmp-v3.0.json",
};

const validators = {
  rda: addFormats(new Ajv2020({ strict: false, allErrors: true })).compile(
    rdaStandard,
  ),
  madmp: addFormats(new Ajv({ strict: false, allErrors: true })).compile(
    madmpStandard,
  ),
};

interface CaseVersion {
  number: number;
  status: PlanVersion["status"];
  created_at: string;
  decided_at: string | null;
  approver?: PlanVersion["approver"];
}

interface CaseInput {
  description: string;
  dmp_id: string;
  plan_mode: PlanMode;
  status: DmpRecord["status"];
  project_name?: string;
  record: {
    created_at: string;
    updated_at: string;
    active_version: number | null;
    versions: CaseVersion[];
  };
  snapshot: Record<string, unknown>;
}

const readJson = (file: string): unknown =>
  JSON.parse(fs.readFileSync(file, "utf8"));

const toRecord = (input: CaseInput): DmpRecord => {
  const snapshot = input.snapshot as unknown as DmpDraft;
  return {
    dmp_id: input.dmp_id,
    title: String(input.snapshot.title ?? ""),
    description: String(input.snapshot.description ?? ""),
    status: input.status,
    created_at: new Date(input.record.created_at),
    updated_at: new Date(input.record.updated_at),
    tasks_generated: false,
    draft: snapshot,
    versions: input.record.versions.map((v) => ({
      number: v.number,
      status: v.status,
      edit_type: "major",
      changes: [],
      snapshot,
      created_at: new Date(v.created_at),
      decided_at: v.decided_at ? new Date(v.decided_at) : undefined,
      approver: v.approver,
      minor_edits: [],
    })),
    active_version: input.record.active_version ?? undefined,
    plan_mode: input.plan_mode,
  };
};

const exportCase = (format: ExportFormat, input: CaseInput): unknown => {
  const record = toRecord(input);
  const result = buildExport(format, {
    draft: record.draft,
    status: input.status,
    record,
    dmpId: input.dmp_id,
    planMode: input.plan_mode,
    projectName: input.project_name,
  });
  if (result.ok) return JSON.parse(result.json);
  return result.vars
    ? { refused: result.reason, vars: result.vars }
    : { refused: result.reason };
};

const writeJson = (file: string, value: unknown) =>
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

const cases = fs
  .readdirSync(CASES_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(FROZEN_NOW);
});

afterAll(() => {
  vi.useRealTimers();
});

describe("export contract fixtures", () => {
  it("has the cases the design names", () => {
    expect(cases).toEqual([
      "approved-without-approver",
      "closed-output",
      "contributor-without-id",
      "independent",
      "no-contact",
      "no-orcid",
      "orcid-contact",
      "special-characters",
      "thai-text",
    ]);
  });

  describe.each(cases)("%s", (name) => {
    const dir = path.join(CASES_DIR, name);
    const input = readJson(path.join(dir, "input.json")) as CaseInput;

    it.each(Object.keys(OUTPUTS) as ExportFormat[])(
      "exports %s exactly as its expected file",
      (format) => {
        const file = path.join(dir, OUTPUTS[format]);
        const actual = exportCase(format, input);
        if (UPDATE) writeJson(file, actual);
        expect(fs.existsSync(file), `${name}/${OUTPUTS[format]}`).toBe(true);
        expect(actual).toEqual(readJson(file));
      },
    );

    it.each(Object.keys(OUTPUTS) as ExportFormat[])(
      "has an expected %s file that is a refusal or valid under its standard",
      (format) => {
        const expected = readJson(path.join(dir, OUTPUTS[format])) as Record<
          string,
          unknown
        >;
        if ("refused" in expected) {
          expect(Object.keys(expected).filter((k) => k !== "vars")).toEqual([
            "refused",
          ]);
          return;
        }
        const validate = validators[format];
        const ok = validate(expected);
        expect(
          ok
            ? []
            : (validate.errors ?? []).map(
                (e) => `${e.instancePath} ${e.message}`,
              ),
        ).toEqual([]);
      },
    );
  });
});
