import { describe, expect, it } from "vitest";
import { DCC_CHECKLIST, DCC_SECTIONS, itemById } from "./index";
import { section1 } from "./sections/s1";
import { section2 } from "./sections/s2";
import { section3 } from "./sections/s3";
import { section4 } from "./sections/s4";
import { draftAfter, itemsWithSimultaneousMatches } from "./test-utils";
import { validateRegistry } from "./validate";

const first = [...section1, ...section2, ...section3, ...section4];

describe("sections 1-4", () => {
  it("sections 1–4 pass validateRegistry", () => {
    expect(validateRegistry(first)).toEqual([]);
  });

  it("sections 1–4 have the 15 ids 1.1–1.3, 2.1–2.5, 3.1–3.3, 4.1–4.4 in order", () => {
    expect(first.map((i) => i.id)).toEqual([
      "1.1", "1.2", "1.3",
      "2.1", "2.2", "2.3", "2.4", "2.5",
      "3.1", "3.2", "3.3",
      "4.1", "4.2", "4.3", "4.4",
    ]);
  });

  it("no two options of one item match the same draft", () => {
    expect(itemsWithSimultaneousMatches(first)).toEqual([]);
  });
});

describe("full checklist", () => {
  const ids = [
    "1.1", "1.2", "1.3",
    "2.1", "2.2", "2.3", "2.4", "2.5",
    "3.1", "3.2", "3.3",
    "4.1", "4.2", "4.3", "4.4",
    "5.1", "5.2", "5.3", "5.4",
    "6.1", "6.2", "6.3", "6.4", "6.5",
    "7.1", "7.2", "7.3", "7.4", "7.5",
    "8.1", "8.2", "8.3", "8.4",
  ];

  it("the full checklist passes validateRegistry", () => {
    expect(validateRegistry(DCC_CHECKLIST)).toEqual([]);
  });

  it("has exactly 33 items with ids 1.1…8.4 per spec §6", () => {
    expect(DCC_CHECKLIST.map((i) => i.id)).toEqual(ids);
  });

  it("each item section matches the number before the dot", () => {
    for (const item of DCC_CHECKLIST) expect(String(item.section)).toBe(item.id.split(".")[0]);
  });

  it("DCC_SECTIONS has 8 entries", () => {
    expect(DCC_SECTIONS.map((s) => s.section)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(DCC_SECTIONS[4].title.en).toBe("Storage and Backup");
  });

  it("itemById(\"7.1\") returns the access item", () => {
    const writes = itemById("7.1")?.options?.flatMap((o) => o.writes ?? []) ?? [];
    expect(writes.length).toBe(3);
    expect(writes.every((w) => w.field === "access")).toBe(true);
    expect(itemById("9.9")).toBeUndefined();
  });

  it("multi items in sections 5–8 are exactly 5.3, 6.2, 7.4, 7.5", () => {
    const multi = DCC_CHECKLIST.filter((i) => i.section >= 5 && i.kind === "multi");
    expect(multi.map((i) => i.id)).toEqual(["5.3", "6.2", "7.4", "7.5"]);
  });

  it("only 8.3 carries the go-to-costs action", () => {
    expect(DCC_CHECKLIST.filter((i) => i.action).map((i) => [i.id, i.action])).toEqual([["8.3", "go-to-costs"]]);
  });

  it("6.4 writes repository and a 10 year duration; 6.3 writes the statement", () => {
    const withWrites = (itemById("6.4")?.options ?? []).filter((o) => o.writes);
    expect(withWrites.length).toBeGreaterThan(0);
    for (const o of withWrites) {
      expect(o.writes?.map((w) => w.field)).toEqual(["preservation.repository", "preservation.duration"]);
      expect(o.writes?.[1].value).toBe("10 years");
    }
    for (const o of itemById("6.3")?.options ?? []) {
      for (const w of o.writes ?? []) expect(w).toMatchObject({ target: "dataset", field: "preservation.statement" });
    }
  });

  it("no two options of one item match the same draft across the whole checklist", () => {
    expect(itemsWithSimultaneousMatches(DCC_CHECKLIST)).toEqual([]);
  });

  it("every option with writes and matches matches the draft its own writes produce", () => {
    const dead: string[] = [];
    for (const item of DCC_CHECKLIST) {
      for (const o of item.options ?? []) {
        if (o.writes && o.matches && !o.matches(draftAfter(o))) dead.push(`${item.id}/${o.id}`);
      }
    }
    expect(dead).toEqual([]);
  });
});
