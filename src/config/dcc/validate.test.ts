import { describe, expect, it } from "vitest";
import type { Bilingual, DccItem, DccOption } from "./types";
import { validateRegistry } from "./validate";

const b = (s = "x"): Bilingual => ({ th: s, en: s });

const option = (id: string, over: Partial<DccOption> = {}): DccOption => ({
  id,
  label: b(),
  summary: b(),
  pros: [b()],
  cons: [b()],
  ...over,
});

const item = (id: string, over: Partial<DccItem> = {}): DccItem => ({
  id,
  section: 1,
  prompt: b(),
  kind: "choice",
  options: [option("a"), option("b")],
  ...over,
});

describe("validateRegistry", () => {
  it("returns [] for a valid fixture", () => {
    const items = [
      item("i1", {
        options: [
          option("a", { writes: [{ target: "plan", field: "title", value: "x" }] }),
          option("b"),
        ],
      }),
      item("i2", { kind: "confirm", options: undefined, confirmFields: ["title"] }),
    ];
    expect(validateRegistry(items)).toEqual([]);
  });

  it("reports duplicate item ids", () => {
    const problems = validateRegistry([item("dup"), item("dup")]);
    expect(problems.join("\n")).toMatch(/dup/);
  });

  it("reports duplicate option ids within an item", () => {
    const problems = validateRegistry([
      item("i1", { options: [option("same"), option("same")] }),
    ]);
    expect(problems.join("\n")).toMatch(/i1.*same/);
  });

  it("reports an empty th or en string anywhere", () => {
    const empty = { th: "", en: "x" };
    const cases: DccItem[] = [
      item("p1", { prompt: empty }),
      item("h1", { hint: { th: "x", en: "" } }),
      item("l1", { options: [option("a", { label: empty }), option("b")] }),
      item("s1", { options: [option("a", { summary: empty }), option("b")] }),
      item("pr1", { options: [option("a", { pros: [empty] }), option("b")] }),
      item("c1", { options: [option("a", { cons: [empty] }), option("b")] }),
    ];
    for (const c of cases) {
      expect(validateRegistry([c]).join("\n")).toContain(c.id);
    }
  });

  it("reports a write to a path missing from the field policy", () => {
    const problems = validateRegistry([
      item("i1", {
        options: [
          option("a", {
            writes: [{ target: "dataset", field: "data_quality_assurance", value: 1 }],
          }),
          option("b"),
        ],
      }),
    ]);
    expect(problems.join("\n")).toMatch(/i1.*a.*data_quality_assurance/);
  });

  it("reports a write to a locked field", () => {
    const problems = validateRegistry([
      item("i1", {
        options: [
          option("a", { writes: [{ target: "plan", field: "schema_version", value: 1 }] }),
          option("b"),
        ],
      }),
    ]);
    expect(problems.join("\n")).toMatch(/i1.*a.*schema_version/);
  });

  it("reports two items writing the same target+field", () => {
    const w = [{ target: "plan" as const, field: "title", value: "x" }];
    const problems = validateRegistry([
      item("i1", { options: [option("a", { writes: w }), option("b")] }),
      item("i2", { options: [option("a", { writes: w }), option("b")] }),
    ]);
    const text = problems.join("\n");
    expect(text).toContain("i1");
    expect(text).toContain("i2");
  });

  it("reports choice/multi items with fewer than 2 options and confirm items without confirmFields", () => {
    const problems = validateRegistry([
      item("few", { options: [option("a")] }),
      item("multi", { kind: "multi", options: undefined }),
      item("conf", { kind: "confirm", options: undefined }),
    ]);
    const text = problems.join("\n");
    expect(text).toContain("few");
    expect(text).toContain("multi");
    expect(text).toContain("conf");
  });

  it("reports pros or cons outside 1-3 entries", () => {
    const problems = validateRegistry([
      item("i1", {
        options: [
          option("none", { pros: [] }),
          option("many", { cons: [b(), b(), b(), b()] }),
        ],
      }),
    ]);
    const text = problems.join("\n");
    expect(text).toMatch(/i1.*none/);
    expect(text).toMatch(/i1.*many/);
  });

  it("reports an item with more than 4 options", () => {
    const five = ["a", "b", "c", "d", "e"].map((id) => option(id));
    const problems = validateRegistry([item("many", { options: five })]);
    expect(problems.some((p) => p.includes("many") && p.includes("4"))).toBe(true);
    const four = five.slice(0, 4);
    expect(validateRegistry([item("ok", { options: four })])).toEqual([]);
  });
});
