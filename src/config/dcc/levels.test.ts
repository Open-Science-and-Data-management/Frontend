import { describe, expect, it } from "vitest";
import { readProposalAnalysis } from "@/api/proposalAnalysis";
import { itemById } from "@/config/dcc";
import { dccLevelOf } from "@/config/dcc/levels";
import type { DccAnswer } from "@/config/dcc/types";
import {
  QUOTE_PEOPLE,
  QUOTE_STORAGE,
  SECTION_PEOPLE,
  SECTION_STORAGE,
  contractDone,
} from "@/test/analyzeDccContract";

const item = (id: string) => itemById(id)!;
const analysis = (
  edit: (d: ReturnType<typeof contractDone>) => void = () => {},
) => {
  const d = contractDone();
  edit(d);
  return readProposalAnalysis(d);
};
const noPeople = { ethical_issues_exist: false };
const answer = (status: "answered" | "skipped"): DccAnswer =>
  ({
    item_id: "4.1",
    status,
    option_ids: status === "answered" ? ["a"] : [],
    answered_by: "u1",
    answered_at: "2026-12-23T09:00:00Z",
  }) as DccAnswer;
const at = (id: string, over: Partial<Parameters<typeof dccLevelOf>[1]> = {}) =>
  dccLevelOf(item(id), {
    analysis: analysis(),
    draft: noPeople,
    proposalFileId: "file-30",
    ...over,
  });

describe("what the researcher decided comes first", () => {
  it("an answered item is answered, whatever the analysis says", () => {
    expect(at("4.1", { answer: answer("answered") })).toEqual({
      kind: "answered",
    });
  });

  it("a skipped item is skipped", () => {
    expect(at("5.1", { answer: answer("skipped") })).toEqual({
      kind: "skipped",
    });
  });
});

describe("no analysis, or one of another proposal", () => {
  it("with no analysis says so, and claims nothing about the proposal", () => {
    expect(at("4.1", { analysis: undefined })).toEqual({ kind: "no-analysis" });
  });

  it("an analysis that had no dcc counts as none", () => {
    const none = analysis((d) => delete (d as { dcc?: unknown }).dcc);
    expect(at("5.1", { analysis: none })).toEqual({ kind: "no-analysis" });
  });

  it("an analysis of another file is stale", () => {
    expect(at("5.1", { proposalFileId: "file-31" })).toEqual({ kind: "stale" });
  });

  it("an analysis when the project no longer has a proposal is stale", () => {
    expect(at("4.1", { proposalFileId: undefined })).toEqual({ kind: "stale" });
  });
});

describe("level 1: in the draft, from the proposal", () => {
  it("gives the option and the quote it rests on", () => {
    expect(at("4.1")).toEqual({
      kind: "in-draft",
      optionId: "d",
      evidence: [
        {
          path: "ethical_issues_exist",
          quote: QUOTE_PEOPLE,
          section: SECTION_PEOPLE,
        },
      ],
    });
  });

  it("no longer holds once the draft says something else: the draft differs", () => {
    expect(at("4.1", { draft: { ethical_issues_exist: true } })).toEqual({
      kind: "draft-differs",
      optionId: "d",
      evidence: [
        {
          path: "ethical_issues_exist",
          quote: QUOTE_PEOPLE,
          section: SECTION_PEOPLE,
        },
      ],
    });
  });

  it("an option the draft can't be compared with holds while its fields are unedited", () => {
    const a = analysis((d) => (d.dcc.in_draft[0].option_id = "a"));
    expect(at("4.1", { analysis: a }).kind).toBe("in-draft");
    expect(
      at("4.1", { analysis: a, edited: ["ethical_issues_exist"] }).kind,
    ).toBe("edited");
  });

  it.each([
    ["guessed", { source: "none" }],
    ["unquoted", { source: "proposal", section: "2.3" }],
    ["missing", undefined],
  ])(
    "an option the draft can't be compared with is never level 1 when its provenance is %s",
    (_, provenance) => {
      const a = analysis((d) => {
        d.dcc.in_draft[0].option_id = "a";
        const map = d.provenance as Record<string, unknown>;
        if (provenance === undefined) delete map.ethical_issues_exist;
        else map.ethical_issues_exist = provenance;
      });
      expect(at("4.1", { analysis: a }).kind).not.toBe("in-draft");
      expect(at("4.1", { analysis: a }).kind).not.toBe("edited");
    },
  );

  it("a confirm item rests on its quoted fields alone", () => {
    const a = analysis((d) => {
      (d.provenance as Record<string, unknown>).title = {
        source: "proposal",
        quote: "Rice genomes",
      };
      (d.dcc as { in_draft: unknown[] }).in_draft = [
        { item_id: "1.2", draft_paths: ["title"] },
      ];
    });
    expect(at("1.2", { analysis: a })).toEqual({
      kind: "in-draft",
      evidence: [{ path: "title", quote: "Rice genomes" }],
    });
  });

  it("with a suggestion for the same option is still level 1", () => {
    const a = analysis((d) =>
      d.dcc.suggestions.push({
        item_id: "4.1",
        recommended_option_id: "d",
        quote: QUOTE_PEOPLE,
        section: SECTION_PEOPLE,
        chunk_index: 3,
      }),
    );
    expect(at("4.1", { analysis: a }).kind).toBe("in-draft");
  });
});

describe("level 2: suggested from the proposal", () => {
  it("gives the suggestion with its quote and section", () => {
    expect(at("5.1")).toEqual({
      kind: "suggested",
      suggestion: {
        item_id: "5.1",
        recommended_option_id: "a",
        quote: QUOTE_STORAGE,
        section: SECTION_STORAGE,
      },
    });
  });

  it("a suggestion where the draft no longer holds: the draft differs, with the suggestion", () => {
    const a = analysis((d) =>
      d.dcc.suggestions.push({
        item_id: "4.1",
        recommended_option_id: "a",
        quote: QUOTE_PEOPLE,
        section: SECTION_PEOPLE,
        chunk_index: 3,
      }),
    );
    const level = at("4.1", {
      analysis: a,
      draft: { ethical_issues_exist: true },
    });
    expect(level.kind).toBe("draft-differs");
    expect(level).toMatchObject({
      optionId: "d",
      suggestion: { item_id: "4.1", recommended_option_id: "a" },
    });
  });
});

describe("the draft and the suggestion disagree", () => {
  it("shows both and picks neither", () => {
    const a = analysis((d) =>
      d.dcc.suggestions.push({
        item_id: "4.1",
        recommended_option_id: "a",
        quote: "ผู้เข้าร่วมลงนามยินยอม",
        section: SECTION_PEOPLE,
        chunk_index: 3,
      }),
    );
    expect(at("4.1", { analysis: a })).toEqual({
      kind: "conflict",
      draftOptionId: "d",
      evidence: [
        {
          path: "ethical_issues_exist",
          quote: QUOTE_PEOPLE,
          section: SECTION_PEOPLE,
        },
      ],
      suggestion: {
        item_id: "4.1",
        recommended_option_id: "a",
        quote: "ผู้เข้าร่วมลงนามยินยอม",
        section: SECTION_PEOPLE,
      },
    });
  });
});

describe("level 3: the proposal has nothing on it", () => {
  it("is the researcher's to decide, with no option and no recommendation", () => {
    expect(at("8.1")).toEqual({ kind: "decide" });
  });

  it("an analysis that found nothing leaves every item to the researcher", () => {
    const empty = analysis((d) => {
      d.dcc.in_draft = [];
      d.dcc.suggestions = [];
    });
    for (const id of ["1.2", "4.1", "5.1", "8.1"])
      expect(at(id, { analysis: empty })).toEqual({ kind: "decide" });
  });
});

const personal = item("4.2");
const planOf = (optionId: string) =>
  personal
    .options!.find((o) => o.id === optionId)!
    .writes!.find((w) => w.field === "personal_data_plan")!.value;
const withSuggestion = (s: Record<string, unknown>) =>
  analysis((d) =>
    (d.dcc.suggestions as unknown[]).push({
      quote: QUOTE_STORAGE,
      section: SECTION_STORAGE,
      ...s,
    }),
  );

describe("level 1 holds only while the researcher hasn't edited its fields", () => {
  it("a field edited back to the same value is no longer level 1", () => {
    const level = at("4.1", { edited: ["ethical_issues_exist"] });
    expect(level.kind).not.toBe("in-draft");
    expect(level).toEqual({
      kind: "edited",
      optionId: "d",
      evidence: [
        {
          path: "ethical_issues_exist",
          quote: QUOTE_PEOPLE,
          section: SECTION_PEOPLE,
        },
      ],
    });
  });

  it("editing another field leaves level 1 alone", () => {
    expect(at("4.1", { edited: ["title", "dataset[0].type"] }).kind).toBe(
      "in-draft",
    );
  });

  it("a path that only starts the same is another field", () => {
    expect(at("4.1", { edited: ["ethical_issues_exist_note"] }).kind).toBe(
      "in-draft",
    );
  });

  it("edited and no longer matching is the draft differing", () => {
    expect(
      at("4.1", {
        edited: ["ethical_issues_exist"],
        draft: { ethical_issues_exist: true },
      }).kind,
    ).toBe("draft-differs");
  });

  it("an edited field of a confirm item leaves it edited", () => {
    const a = analysis((d) => {
      (d.provenance as Record<string, unknown>).title = {
        source: "proposal",
        quote: "Rice genomes",
      };
      (d.dcc as { in_draft: unknown[] }).in_draft = [
        { item_id: "1.2", draft_paths: ["title"] },
      ];
    });
    expect(at("1.2", { analysis: a, edited: ["title"] })).toEqual({
      kind: "edited",
      evidence: [{ path: "title", quote: "Rice genomes" }],
    });
  });

  it("an edited field with a different suggestion is edited, not a conflict", () => {
    const a = withSuggestion({ item_id: "4.1", recommended_option_id: "a" });
    expect(
      at("4.1", { analysis: a, edited: ["ethical_issues_exist"] }).kind,
    ).toBe("edited");
  });
});

describe("the draft differs from the proposal", () => {
  it("is never level 3, the proposal covers it", () => {
    const level = at("4.1", { draft: {} });
    expect(level.kind).toBe("draft-differs");
    expect(level.kind).not.toBe("decide");
  });

  it("a saved answer comes before it", () => {
    expect(
      at("4.1", {
        draft: { ethical_issues_exist: true },
        answer: answer("answered"),
      }),
    ).toEqual({ kind: "answered" });
  });

  it("a skip comes before it", () => {
    expect(
      at("4.1", {
        draft: { ethical_issues_exist: true },
        answer: answer("skipped"),
      }),
    ).toEqual({ kind: "skipped" });
  });

  it("a suggestion the draft clearly contradicts", () => {
    const a = withSuggestion({ item_id: "4.2", recommended_option_id: "a" });
    const level = at("4.2", {
      analysis: a,
      draft: { dataset: [{ personal_data_plan: planOf("b") }] },
    });
    expect(level).toEqual({
      kind: "draft-differs",
      suggestion: {
        item_id: "4.2",
        recommended_option_id: "a",
        quote: QUOTE_STORAGE,
        section: SECTION_STORAGE,
      },
    });
  });

  it("a suggestion the draft agrees with stays a suggestion", () => {
    const a = withSuggestion({ item_id: "4.2", recommended_option_id: "a" });
    expect(
      at("4.2", {
        analysis: a,
        draft: { dataset: [{ personal_data_plan: planOf("a") }] },
      }).kind,
    ).toBe("suggested");
  });

  it("a suggestion where the draft holds nothing yet stays a suggestion", () => {
    const a = withSuggestion({ item_id: "4.2", recommended_option_id: "a" });
    expect(at("4.2", { analysis: a, draft: {} }).kind).toBe("suggested");
  });

  it("a suggestion on an item the draft can't be compared with stays a suggestion", () => {
    expect(at("5.1", { draft: { ethical_issues_exist: true } }).kind).toBe(
      "suggested",
    );
  });

  it("a suggestion of an option with no match, with another option matching, stays a suggestion", () => {
    const a = withSuggestion({ item_id: "4.2", recommended_option_id: "d" });
    expect(
      at("4.2", {
        analysis: a,
        draft: { dataset: [{ personal_data_plan: planOf("b") }] },
      }).kind,
    ).toBe("suggested");
  });
});
