import { describe, expect, it } from "vitest";
import { merge3, merge3Detailed, pathKey, setAtPath, valueAtPath } from "./merge3";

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

describe("merge3Detailed: where both sides changed the same thing (F8)", () => {
  const ds = (id: string, more: Record<string, unknown> = {}) => ({ dataset_id: id, title: id, ...more });

  it("reports nothing when the sides don't clash, and merges as merge3 does", () => {
    const base = { title: "A", description: "D" };
    const mine = { title: "A2", description: "D" };
    const theirs = { title: "A", description: "D2" };
    const { merged, conflicts } = merge3Detailed(base, mine, theirs);
    expect(conflicts).toEqual([]);
    expect(merged).toEqual(merge3(base, mine, theirs));
    expect(merged).toEqual({ title: "A2", description: "D2" });
  });

  it("reports a field both changed, with all three values; the person's stands meanwhile", () => {
    const { merged, conflicts } = merge3Detailed({ title: "A" }, { title: "Mine" }, { title: "Theirs" });
    expect(merged).toEqual({ title: "Mine" });
    expect(conflicts).toEqual([{ path: ["title"], base: "A", mine: "Mine", theirs: "Theirs" }]);
  });

  it("finds a clash inside an item by the item's id, not its position", () => {
    const base = { dataset: [ds("a", { access: "open" }), ds("b", { access: "open" })] };
    const mine = { dataset: [ds("a", { access: "open" }), ds("b", { access: "closed" })] };
    // They reordered and changed b's access.
    const theirs = { dataset: [ds("b", { access: "shared" }), ds("a", { access: "open" })] };
    const { conflicts } = merge3Detailed(base, mine, theirs);
    expect(conflicts).toEqual([
      { path: ["dataset", { idKey: "dataset_id", id: "b" }, "access"], base: "open", mine: "closed", theirs: "shared" },
    ]);
    expect(pathKey(conflicts[0].path)).toBe("dataset[b].access");
  });

  it("reports an item deleted here and edited there, keeping the edit meanwhile", () => {
    const base = { dataset: [ds("a"), ds("b")] };
    const mine = { dataset: [ds("a")] };
    const theirs = { dataset: [ds("a"), ds("b", { title: "B edited" })] };
    const { merged, conflicts } = merge3Detailed(base, mine, theirs);
    expect(merged.dataset).toHaveLength(2);
    expect(conflicts).toEqual([
      { path: ["dataset", { idKey: "dataset_id", id: "b" }], base: ds("b"), mine: undefined, theirs: ds("b", { title: "B edited" }) },
    ]);
  });

  it("reports an item edited here and deleted there, keeping the edit meanwhile", () => {
    const base = { dataset: [ds("a"), ds("b")] };
    const mine = { dataset: [ds("a"), ds("b", { title: "B mine" })] };
    const theirs = { dataset: [ds("a")] };
    const { merged, conflicts } = merge3Detailed(base, mine, theirs);
    expect(merged.dataset?.map((d) => d.title)).toEqual(["a", "B mine"]);
    expect(conflicts[0]).toMatchObject({ mine: ds("b", { title: "B mine" }), theirs: undefined });
  });

  it("tells a removed field, an emptied one and a changed one apart", () => {
    const { conflicts } = merge3Detailed(
      { a: "x", b: "x", c: "x" },
      { b: "", c: "mine" },
      { a: "theirs", b: "theirs", c: undefined },
    );
    expect(conflicts).toEqual([
      { path: ["a"], base: "x", mine: undefined, theirs: "theirs" },
      { path: ["b"], base: "x", mine: "", theirs: "theirs" },
      { path: ["c"], base: "x", mine: "mine", theirs: undefined },
    ]);
  });

  it("treats null and a missing value as the same, so they don't clash", () => {
    const { conflicts } = merge3Detailed({ a: "x" }, { a: null }, { a: undefined });
    expect(conflicts).toEqual([]);
  });

  it("treats a list without ids as one value", () => {
    const { conflicts } = merge3Detailed({ keyword: ["a"] }, { keyword: ["a", "m"] }, { keyword: ["a", "t"] });
    expect(conflicts).toEqual([{ path: ["keyword"], base: ["a"], mine: ["a", "m"], theirs: ["a", "t"] }]);
  });
});

describe("valueAtPath and setAtPath", () => {
  const plan = {
    title: "T",
    dataset: [
      { dataset_id: "a", title: "A", preservation: { repository: "r" } },
      { dataset_id: "b", title: "B" },
    ],
  };
  const b = { idKey: "dataset_id", id: "b" };

  it("read by id", () => {
    expect(valueAtPath(plan, ["dataset", b, "title"])).toBe("B");
    expect(valueAtPath(plan, ["dataset", { idKey: "dataset_id", id: "zz" }, "title"])).toBeUndefined();
    expect(valueAtPath(plan, ["dataset", { idKey: "dataset_id", id: "a" }, "preservation", "repository"])).toBe("r");
  });

  it("set one value, leaving every other field and item as it was", () => {
    const next = setAtPath(plan, ["dataset", b, "title"], "B2");
    expect(next.dataset.map((d) => d.title)).toEqual(["A", "B2"]);
    expect(next.dataset[0]).toBe(plan.dataset[0]);
    expect(plan.dataset[1].title).toBe("B"); // not mutated
  });

  it("remove a field or an item with undefined", () => {
    expect(setAtPath(plan, ["title"], undefined)).not.toHaveProperty("title");
    expect(setAtPath(plan, ["dataset", b], undefined).dataset.map((d) => d.dataset_id)).toEqual(["a"]);
  });

  it("put back an item that isn't there, at the end", () => {
    const without = setAtPath(plan, ["dataset", b], undefined);
    const back = setAtPath(without, ["dataset", b], plan.dataset[1]);
    expect(back.dataset.map((d) => d.dataset_id)).toEqual(["a", "b"]);
  });
});
