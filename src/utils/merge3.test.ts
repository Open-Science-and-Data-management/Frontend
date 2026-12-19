import { describe, expect, it } from "vitest";
import { merge3 } from "./merge3";

const ds = (id: string, extra: Record<string, unknown> = {}) => ({
  dataset_id: id,
  title: `Dataset ${id}`,
  ...extra,
});

describe("merge3", () => {
  it("takes the side that changed a field", () => {
    const base = { title: "A", description: "x" };
    expect(merge3(base, { ...base, title: "B" }, { ...base, description: "y" })).toEqual({
      title: "B",
      description: "y",
    });
  });

  it("lets the person win when both changed the same field (A → B here, A → C there)", () => {
    expect(merge3({ title: "Research A" }, { title: "Research B" }, { title: "Research C" })).toEqual({
      title: "Research B",
    });
  });

  it("keeps a field the person cleared", () => {
    const base = { title: "A", description: "x" };
    const mine = { title: "A" };
    expect(merge3(base, mine, { ...base, title: "C" })).toEqual({ title: "C" });
  });

  it("merges edits to different fields of the same item", () => {
    const base = { dataset: [ds("1", { description: "old" })] };
    const mine = { dataset: [ds("1", { description: "mine" })] };
    const theirs = { dataset: [ds("1", { description: "old", title: "Renamed" })] };
    expect(merge3(base, mine, theirs).dataset).toEqual([
      ds("1", { description: "mine", title: "Renamed" }),
    ]);
  });

  it("matches items by id, not position, when the other side reordered or inserted", () => {
    const base = { dataset: [ds("1"), ds("2")] };
    const mine = { dataset: [ds("1"), ds("2", { title: "Two, edited" })] };
    const theirs = { dataset: [ds("0"), ds("2"), ds("1")] };
    expect(merge3(base, mine, theirs).dataset).toEqual([
      ds("0"),
      ds("2", { title: "Two, edited" }),
      ds("1"),
    ]);
  });

  it("keeps edits to dataset[0] and dataset[1] made on different sides", () => {
    const base = { dataset: [ds("1"), ds("2")] };
    const mine = { dataset: [ds("1", { title: "Mine" }), ds("2")] };
    const theirs = { dataset: [ds("1"), ds("2", { title: "Theirs" })] };
    expect(merge3(base, mine, theirs).dataset).toEqual([
      ds("1", { title: "Mine" }),
      ds("2", { title: "Theirs" }),
    ]);
  });

  it("keeps items added on both sides, each where it was added", () => {
    const base = { dataset: [ds("1")] };
    const mine = { dataset: [ds("1"), ds("mine")] };
    const theirs = { dataset: [ds("theirs"), ds("1")] };
    expect(merge3(base, mine, theirs).dataset!.map((d) => d.dataset_id)).toEqual([
      "theirs",
      "1",
      "mine",
    ]);
  });

  it("drops an item one side deleted and the other left alone", () => {
    const base = { dataset: [ds("1"), ds("2")] };
    expect(merge3(base, { dataset: [ds("1")] }, base).dataset).toEqual([ds("1")]);
    expect(merge3(base, base, { dataset: [ds("2")] }).dataset).toEqual([ds("2")]);
  });

  it("keeps an item one side deleted and the other edited, with the edit", () => {
    const base = { dataset: [ds("1"), ds("2")] };
    const mine = { dataset: [ds("1"), ds("2", { title: "Edited here" })] };
    const theirs = { dataset: [ds("1")] };
    expect(merge3(base, mine, theirs).dataset).toEqual([
      ds("1"),
      ds("2", { title: "Edited here" }),
    ]);
  });

  it("keeps the AI's new outputs next to the one the person edited during the run", () => {
    // An AI redraft gives every output a new id.
    const base = { dataset: [ds("old")] };
    const mine = { dataset: [ds("old", { title: "Edited during the run" })] };
    const theirs = { dataset: [ds("ai-1"), ds("ai-2")] };
    expect(merge3(base, mine, theirs).dataset!.map((d) => d.dataset_id)).toEqual([
      "old",
      "ai-1",
      "ai-2",
    ]);
  });

  it("treats lists without ids as one value", () => {
    const base = { keyword: ["a"] };
    expect(merge3(base, { keyword: ["a", "b"] }, { keyword: ["c"] })).toEqual({ keyword: ["a", "b"] });
  });
});
