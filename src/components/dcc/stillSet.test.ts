import { describe, expect, it } from "vitest";
import { itemById } from "@/config/dcc";
import type { DccAnswer } from "@/config/dcc/types";
import { stillSet } from "./stillSet";

const CC_BY = "https://creativecommons.org/licenses/by/4.0/";

const answer = (item_id: string, over: Partial<DccAnswer> = {}): DccAnswer => ({
  item_id,
  status: "answered",
  option_ids: [],
  answered_by: "u",
  answered_at: "2026-12-13T00:00:00Z",
  ...over,
});

const withLicense = {
  dataset: [{ dataset_id: "ds1", distribution: [{ license: CC_BY }] }],
};

describe("stillSet", () => {
  it("is empty for items that don't write to the plan", () => {
    expect(stillSet(itemById("3.1")!, undefined, withLicense)).toEqual([]);
  });

  it("lists the draft's value when the item has no answer (never answered or cleared)", () => {
    expect(stillSet(itemById("4.4")!, undefined, withLicense)).toEqual([
      { target: "dataset", field: "distribution.license", value: CC_BY, section: "dataset" },
    ]);
  });

  it("lists it after a skip and after an other answer", () => {
    const item = itemById("4.4")!;
    expect(stillSet(item, answer("4.4", { status: "skipped" }), withLicense)).toHaveLength(1);
    expect(stillSet(item, answer("4.4", { other_text: "own" }), withLicense)).toHaveLength(1);
  });

  it("is empty when a chosen option writes that field", () => {
    expect(stillSet(itemById("4.4")!, answer("4.4", { option_ids: ["a"] }), withLicense)).toEqual(
      [],
    );
  });

  it("is empty when the draft holds no value", () => {
    expect(stillSet(itemById("4.4")!, undefined, { dataset: [{ dataset_id: "ds1" }] })).toEqual(
      [],
    );
    expect(stillSet(itemById("4.4")!, undefined, {})).toEqual([]);
  });

  it("points plan fields at their section and input", () => {
    expect(stillSet(itemById("4.1")!, undefined, { ethical_issues_exist: false })).toEqual([
      {
        target: "plan",
        field: "ethical_issues_exist",
        value: false,
        section: "ethical",
        fieldId: "ethical_issues_exist",
      },
    ]);
  });
});
