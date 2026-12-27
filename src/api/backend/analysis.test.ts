import { describe, expect, it } from "vitest";
import { coverageOf, draftFromAnalysis } from "@/api/backend/analysis";
import { createEmptyDataset } from "@/store/dmpStore";
import { dayString } from "@/utils/calendarDate";

const toDraft = (analysis: Parameters<typeof draftFromAnalysis>[0]) =>
  draftFromAnalysis(analysis, createEmptyDataset);

describe("a proposal analysis becomes a draft plan", () => {
  it("carries over what the proposal said", () => {
    const draft = toDraft({
      general_info: {
        title: "ข้าวทนแล้ง",
        description: "โครงการ",
        language: "th-TH",
        begin_date: "2026-01-01",
        end_date: "2027-12-31",
      },
      research_outputs: [
        {
          title: "Genomes",
          type: "raw",
          domain: "Life Sciences",
          keyword: ["rice"],
          schema_fields: [{ name: "sample_id" }],
        },
        { title: "Pipeline", type: "software" },
      ],
      ethics: { ethical_issues_exist: false },
    });

    expect(draft.title).toBe("ข้าวทนแล้ง");
    expect(draft.language).toBe("th");
    expect(dayString(draft.begin_date)).toBe("2026-01-01");
    expect(draft.dataset?.map((d) => [d.type, d.domain])).toEqual([
      ["raw", "life_sciences"],
      ["software", "generic"],
    ]);
    expect(coverageOf(draft)).toBe("ok");
  });

  it("leaves decisions and unknowns to the researcher", () => {
    const draft = toDraft({
      research_outputs: [{ title: "Interviews", type: "raw" }],
      participants: [
        { name: "A", role: "PI", email: "not an email", orcid: "1234" },
      ],
      expenses: [{ title: "Cloud" }],
    });

    expect(draft.dataset?.[0]).toMatchObject({
      personal_data: "unknown",
      sensitive_data: "unknown",
      protection_level: "",
    });
    expect(draft.contributor?.[0]).toMatchObject({
      email: "",
      is_contact: false,
    });
    expect(draft.contributor?.[0].orcid).toBeUndefined();
    expect(draft.cost?.[0].value).toBe(0);
    expect(draft.ethical_issues_exist).toBeUndefined();
  });

  it("drops a report link the browser shouldn't follow", () => {
    const draft = toDraft({
      ethics: {
        ethical_issues_exist: true,
        ethical_issues_description: "Interviews",
        ethical_issues_report: "javascript:alert(1)",
      },
    });
    expect(draft.ethical_issues_report).toBeUndefined();
  });

  it("calls a proposal with no outputs thin", () => {
    expect(coverageOf(toDraft({ general_info: { title: "Only" } }))).toBe(
      "low",
    );
  });
});
