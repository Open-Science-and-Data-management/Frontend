import { describe, expect, it } from "vitest";
import { answersToDirection } from "./direction";
import type { DccAnswer } from "./types";

const answer = (item_id: string, extra: Partial<DccAnswer> = {}): DccAnswer => ({
  item_id,
  status: "answered",
  option_ids: [],
  answered_by: "u",
  answered_at: "2026-12-13T00:00:00Z",
  ...extra,
});

describe("answersToDirection", () => {
  it("returns an empty string when there are no answers", () => {
    expect(answersToDirection({})).toBe("");
  });

  it("writes the English prompt and option label", () => {
    const text = answersToDirection({ "7.1": answer("7.1", { option_ids: ["a"] }) });
    expect(text).toBe(
      "DCC 7.1 (With whom will you share the data, and under what conditions?): Anyone, openly.",
    );
  });

  it("uses the typed text instead of a label for other answers", () => {
    const text = answersToDirection({
      "7.1": answer("7.1", { other_text: "Only partner labs" }),
    });
    expect(text).toContain("): Only partner labs.");
    expect(text).not.toContain("Anyone");
  });

  it("skips skipped answers and answers with nothing to say", () => {
    expect(
      answersToDirection({
        "7.1": answer("7.1", { status: "skipped" }),
        "7.2": answer("7.2"),
        "9.9": answer("9.9", { option_ids: ["a"] }),
      }),
    ).toBe("");
  });

  it("joins several answers in checklist order", () => {
    const text = answersToDirection({
      "7.2": answer("7.2", { option_ids: ["a"] }),
      "7.1": answer("7.1", { option_ids: ["a"] }),
    });
    expect(text.indexOf("DCC 7.1")).toBeLessThan(text.indexOf("DCC 7.2"));
    expect(text).toMatch(/\. DCC 7\.2 /);
  });

  it("names an AI option by its label from the suggestion", () => {
    const text = answersToDirection(
      { "3.1": answer("3.1", { option_ids: ["ai-1"] }) },
      {
        "3.1": {
          item_id: "3.1",
          options: [
            {
              id: "ai-1",
              label: { th: "แบบฟอร์มของโครงการ", en: "The project's own form" },
              summary: { th: "", en: "" },
              pros: [],
              cons: [],
            },
          ],
        },
      },
    );
    expect(text).toMatch(/\): The project's own form\.$/);
  });
});
