import { describe, expect, it } from "vitest";
import type { DmpDraft } from "@/types/dmp";
import { DCC_CHECKLIST, itemById } from "./index";
import { answeredCount, draftMatch, itemStatus, sectionStatus } from "./progress";
import type { DccAnswer } from "./types";

const ans = (item_id: string, status: DccAnswer["status"]): DccAnswer => ({
  item_id,
  status,
  option_ids: [],
  answered_by: "u",
  answered_at: "2026-01-01T00:00:00Z",
});

describe("progress", () => {
  it("itemStatus", () => {
    const answers = { "1.1": ans("1.1", "answered"), "1.2": ans("1.2", "skipped") };
    expect(itemStatus(answers, "1.1")).toBe("answered");
    expect(itemStatus(answers, "1.2")).toBe("skipped");
    expect(itemStatus(answers, "1.3")).toBe("unanswered");
  });

  it("sectionStatus", () => {
    const ids = DCC_CHECKLIST.filter((i) => i.section === 1).map((i) => i.id);
    expect(sectionStatus({}, 1)).toBe("empty");
    expect(sectionStatus({ [ids[0]]: ans(ids[0], "answered") }, 1)).toBe("partial");
    const all = Object.fromEntries(
      ids.map((id, n) => [id, ans(id, n % 2 ? "skipped" : "answered")]),
    );
    expect(sectionStatus(all, 1)).toBe("done");
  });

  it("answeredCount does not count skipped", () => {
    expect(
      answeredCount({ "1.1": ans("1.1", "answered"), "1.2": ans("1.2", "skipped") }),
    ).toBe(1);
  });

  it("draftMatch recomputes from the draft it is given", () => {
    const item = itemById("7.1")!;
    const mk = (access: string) =>
      ({ dataset: [{ access, distribution: [] }] }) as unknown as DmpDraft;
    expect(draftMatch(item, mk("open"))?.id).toBe("a");
    expect(draftMatch(item, mk("shared"))?.id).toBe("b");
  });
});
