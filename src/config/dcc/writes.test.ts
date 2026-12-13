import { describe, expect, it } from "vitest";
import type { DmpDraft } from "@/types/dmp";
import { itemById } from "./index";
import { planWrites } from "./writes";

const mk = (datasets: Record<string, unknown>[]): DmpDraft =>
  ({ dataset: datasets }) as unknown as DmpDraft;
const item = (id: string) => {
  const found = itemById(id);
  if (!found) throw new Error(id);
  return found;
};
const two = () =>
  mk([
    { dataset_id: "d1", distribution: [] },
    { dataset_id: "d2", distribution: [] },
  ]);

describe("planWrites", () => {
  it("writes access to every dataset when datasetIds is omitted", () => {
    const plan = planWrites({ item: item("7.1"), optionIds: ["a"], draft: two() });
    expect(plan.changes).toHaveLength(2);
    expect(plan.changes.map((c) => c.to)).toEqual(["open", "open"]);
  });

  it("writes only the chosen datasets", () => {
    const plan = planWrites({ item: item("7.1"), optionIds: ["a"], draft: two(), datasetIds: ["d2"] });
    expect(plan.changes).toHaveLength(1);
    expect(plan.changes[0].datasetId).toBe("d2");
  });

  it("ignores dataset ids that no longer exist", () => {
    const plan = planWrites({ item: item("7.1"), optionIds: ["a"], draft: two(), datasetIds: ["gone"] });
    expect(plan.changes).toEqual([]);
  });

  it("flags a conflict when the draft holds a different value", () => {
    const draft = mk([{ dataset_id: "d1", access: "closed", distribution: [] }]);
    const plan = planWrites({ item: item("7.1"), optionIds: ["a"], draft });
    expect(plan.changes).toHaveLength(1);
    expect(plan.conflicts).toHaveLength(1);
  });

  it("no conflict when the current value came from the previous option of the same item", () => {
    const draft = mk([{ dataset_id: "d1", access: "shared", distribution: [] }]);
    const plan = planWrites({ item: item("7.1"), optionIds: ["a"], previousOptionIds: ["b"], draft });
    expect(plan.changes).toHaveLength(1);
    expect(plan.conflicts).toEqual([]);
  });

  it("no change when the value is already equal", () => {
    const draft = mk([{ dataset_id: "d1", access: "open", distribution: [] }]);
    const plan = planWrites({ item: item("7.1"), optionIds: ["a"], draft });
    expect(plan.changes).toEqual([]);
    expect(plan.conflicts).toEqual([]);
  });

  it("writes license to every distribution of the chosen datasets", () => {
    const draft = mk([
      { dataset_id: "d1", distribution: [{ distribution_id: "x1" }, { distribution_id: "x2" }] },
      { dataset_id: "d2", distribution: [] },
    ]);
    const license = item("4.4");
    const plan = planWrites({ item: license, optionIds: [license.options![0].id], draft });
    expect(plan.changes.map((c) => [c.datasetId, c.distributionId])).toEqual([
      ["d1", "x1"],
      ["d1", "x2"],
    ]);
  });

  it("skippedForNoDataset is true for a dataset item on a plan with no datasets", () => {
    const plan = planWrites({ item: item("7.1"), optionIds: ["a"], draft: mk([]) });
    expect(plan.skippedForNoDataset).toBe(true);
    expect(plan.changes).toEqual([]);
  });

  it("majorTrigger is true for access and false for preservation.statement", () => {
    const draft = mk([{ dataset_id: "d1", distribution: [] }]);
    expect(planWrites({ item: item("7.1"), optionIds: ["a"], draft }).majorTrigger).toBe(true);
    const six = item("6.3");
    const plan = planWrites({ item: six, optionIds: [six.options![0].id], draft });
    expect(plan.changes.length).toBeGreaterThan(0);
    expect(plan.majorTrigger).toBe(false);
  });

  it("other/skip (optionIds []) produces no changes", () => {
    const plan = planWrites({ item: item("7.1"), optionIds: [], draft: two() });
    expect(plan.changes).toEqual([]);
    expect(plan.conflicts).toEqual([]);
    expect(plan.majorTrigger).toBe(false);
  });

  it("writes plan-level fields", () => {
    const four = item("4.1");
    const opt = four.options!.find((o) => o.writes?.length)!;
    const plan = planWrites({ item: four, optionIds: [opt.id], draft: mk([]) });
    expect(plan.changes[0].write.target).toBe("plan");
    expect(plan.skippedForNoDataset).toBe(false);
  });
});
