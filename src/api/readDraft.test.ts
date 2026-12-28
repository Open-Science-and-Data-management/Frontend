import { describe, expect, it } from "vitest";
import { readDraft } from "./dmpsApi";

// Drafts written by the AI or by older clients can carry list items with no
// id. The editor finds items by id, so two id-less contributors would edit
// as one.
describe("readDraft gives every list item an id", () => {
  const raw = {
    contributor: [
      { name: "A", role: "PI", email: "a@example.edu", is_contact: true },
      { name: "B", role: "Co-I", email: "b@example.edu", is_contact: false },
    ],
    cost: [{ title: "Storage", value: 100, currency_code: "THB" }],
    dataset: [
      { title: "Raw", distribution: [{ title: "v1" }, { title: "v2" }] },
      { title: "Clean", distribution: [] },
    ],
  };

  it("adds distinct ids to contributors, costs, datasets and distributions", () => {
    const draft = readDraft(raw);
    const contributorIds = (draft.contributor ?? []).map((c) => c.contributor_id);
    expect(contributorIds.every(Boolean)).toBe(true);
    expect(new Set(contributorIds).size).toBe(2);
    expect(draft.cost?.[0].cost_id).toBeTruthy();
    const datasetIds = (draft.dataset ?? []).map((d) => d.dataset_id);
    expect(new Set(datasetIds).size).toBe(2);
    const distIds = (draft.dataset?.[0].distribution ?? []).map((d) => d.distribution_id);
    expect(distIds.every(Boolean)).toBe(true);
    expect(new Set(distIds).size).toBe(2);
  });

  it("gives the same ids every time the same draft is read", () => {
    expect(readDraft(raw)).toEqual(readDraft(raw));
  });

  it("keeps ids that are already there and never reuses one", () => {
    const draft = readDraft({
      contributor: [
        { contributor_id: "contributor-1", name: "Kept", role: "PI" },
        { name: "New", role: "Co-I" },
      ],
    });
    const ids = (draft.contributor ?? []).map((c) => c.contributor_id);
    expect(ids[0]).toBe("contributor-1");
    expect(ids[1]).toBeTruthy();
    expect(ids[1]).not.toBe("contributor-1");
  });

  it("doesn't touch the raw object it was given", () => {
    const copy = JSON.parse(JSON.stringify(raw));
    readDraft(raw);
    expect(raw).toEqual(copy);
  });
});

describe("readDraft of a plan that isn't finished yet", () => {
  it("still reads its dates while an output has no protection level", () => {
    const draft = readDraft({
      begin_date: "2025-10-01T00:00:00.000Z",
      end_date: "not a date",
      dataset: [{ type: "publication", title: "Paper", protection_level: "" }],
    });
    expect(draft.begin_date).toEqual(new Date("2025-10-01T00:00:00.000Z"));
    expect(draft.end_date).toBe("not a date");
    expect(draft.dataset?.[0].title).toBe("Paper");
  });
});
