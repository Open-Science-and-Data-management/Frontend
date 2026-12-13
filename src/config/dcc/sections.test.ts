import { describe, expect, it } from "vitest";
import { section1 } from "./sections/s1";
import { section2 } from "./sections/s2";
import { section3 } from "./sections/s3";
import { section4 } from "./sections/s4";
import { itemsWithSimultaneousMatches } from "./test-utils";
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
