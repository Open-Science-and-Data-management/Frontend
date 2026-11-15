import { describe, expect, it } from "vitest";
import { ApiError } from "@/api/http";
import type { DmpDraft } from "@/types/dmp";
import {
  describeHeld,
  prune,
  refusedPart,
  withoutRefused,
  type Refusals,
} from "./heldBack";

const invalid = (
  param: string,
  message = "String must contain at least 1 character(s)",
) => new ApiError({ status: 400, code: "field_invalid", param, message });

const blank = { contributor_id: "c1", name: "", role: "", email: "" };
const named = {
  contributor_id: "c2",
  name: "Somchai",
  role: "PI",
  email: "s@example.org",
};

const refuse = (draft: DmpDraft, err: unknown, refused: Refusals) => {
  const part = refusedPart(draft, err);
  if (part) refused.set(part.key, { field: part.field, message: part.message });
  return part;
};

describe("holding back what the server refused", () => {
  it("holds back the item the error points at, and only it", () => {
    const draft = { title: "x", contributor: [named, blank] } as DmpDraft;
    const refused: Refusals = new Map();
    refuse(draft, invalid("/draft/contributor/1/name"), refused);
    expect(withoutRefused(draft, refused).contributor).toEqual([named]);
    expect(withoutRefused(draft, refused).title).toBe("x");
  });

  it("leaves a list out rather than sending it empty", () => {
    // The real server refuses `contributor: []` but takes a draft without it.
    const draft = { title: "x", contributor: [blank] } as DmpDraft;
    const refused: Refusals = new Map();
    refuse(draft, invalid("/draft/contributor/0/name"), refused);
    expect("contributor" in withoutRefused(draft, refused)).toBe(false);
  });

  it("recognises the item by content, so editing it sends it again", () => {
    const refused: Refusals = new Map();
    refuse(
      { contributor: [blank] } as DmpDraft,
      invalid("/draft/contributor/0/name"),
      refused,
    );
    const edited = { contributor: [{ ...blank, name: "Somchai" }] } as DmpDraft;
    expect(withoutRefused(edited, refused).contributor).toHaveLength(1);
  });

  it("names what's held back the way the page does", () => {
    const draft = { contributor: [named, blank] } as DmpDraft;
    const refused: Refusals = new Map();
    refuse(draft, invalid("/draft/contributor/1/name"), refused);
    expect(describeHeld(draft, refused)).toEqual([
      { label: "Contributor 2", reason: "add a name" },
    ]);
  });

  it("ignores errors that don't point inside the draft", () => {
    expect(refusedPart({}, invalid("/draft_revision"))).toBeNull();
    expect(
      refusedPart(
        {},
        new ApiError({ status: 500, code: "internal", message: "x" }),
      ),
    ).toBeNull();
    expect(
      refusedPart(
        { title: "x" } as DmpDraft,
        invalid("/draft/contributor/0/name"),
      ),
    ).toBeNull();
  });

  it("forgets refusals once the item is gone", () => {
    const draft = { contributor: [blank] } as DmpDraft;
    const refused: Refusals = new Map();
    refuse(draft, invalid("/draft/contributor/0/name"), refused);
    prune({ contributor: [] } as DmpDraft, refused);
    expect(refused.size).toBe(0);
  });
});
