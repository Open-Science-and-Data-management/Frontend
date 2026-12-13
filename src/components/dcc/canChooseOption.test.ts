import { describe, expect, it } from "vitest";
import { canChooseOption } from "./canChooseOption";

describe("canChooseOption", () => {
  it("allows any choice when applying to every dataset", () => {
    expect(canChooseOption({ scope: "all", selected: [] })).toBe(true);
  });

  it("blocks choosing in pick mode with no dataset ticked", () => {
    expect(canChooseOption({ scope: "some", selected: [] })).toBe(false);
  });

  it("allows choosing in pick mode once a dataset is ticked", () => {
    expect(canChooseOption({ scope: "some", selected: ["d1"] })).toBe(true);
  });
});
