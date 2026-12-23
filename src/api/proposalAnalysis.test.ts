import { describe, expect, it } from "vitest";
import { readProposalAnalysis } from "@/api/proposalAnalysis";
import {
  QUOTE_PEOPLE,
  QUOTE_STORAGE,
  SECTION_PEOPLE,
  SECTION_STORAGE,
  SOURCE,
  contractDone,
} from "@/test/analyzeDccContract";

type Done = ReturnType<typeof contractDone>;
const done = (edit: (d: Done) => void = () => {}) => {
  const d = contractDone();
  edit(d);
  return d as unknown as { dcc?: unknown; provenance?: unknown };
};
const dccOf = (d: { dcc?: unknown; provenance?: unknown }) =>
  readProposalAnalysis(d).dcc;

describe("reading the Analyze answer the contract describes", () => {
  it("keeps the provenance, the source, the item in the draft and the suggestion", () => {
    const read = readProposalAnalysis(done());
    expect(read.provenance).toEqual({
      ethical_issues_exist: {
        source: "proposal",
        section: SECTION_PEOPLE,
        quote: QUOTE_PEOPLE,
      },
      title: { source: "none" },
    });
    expect(read.dcc).toEqual({
      source: SOURCE,
      in_draft: [
        {
          item_id: "4.1",
          draft_paths: ["ethical_issues_exist"],
          option_id: "d",
        },
      ],
      suggestions: [
        {
          item_id: "5.1",
          recommended_option_id: "a",
          quote: QUOTE_STORAGE,
          section: SECTION_STORAGE,
        },
      ],
    });
  });

  it("an answer with no dcc still gives its provenance", () => {
    const read = readProposalAnalysis(
      done((d) => delete (d as Partial<Done>).dcc),
    );
    expect(read.dcc).toBeNull();
    expect(Object.keys(read.provenance)).toEqual([
      "ethical_issues_exist",
      "title",
    ]);
  });

  it("an answer with neither gives no provenance and no analysis", () => {
    expect(readProposalAnalysis({})).toEqual({ provenance: {}, dcc: null });
  });

  it("never gives answers, only evidence", () => {
    const read = readProposalAnalysis(done());
    expect(Object.keys(read).sort()).toEqual(["dcc", "provenance"]);
    expect(Object.keys(read.dcc!).sort()).toEqual([
      "in_draft",
      "source",
      "suggestions",
    ]);
    expect(JSON.stringify(read)).not.toMatch(
      /"(status|option_ids|answered_by|answered_at)"/,
    );
  });
});

describe("an analysis that isn't in the contract's shape is not used", () => {
  it.each([
    ["a string", "dcc"],
    ["a list", []],
    ["null", null],
    ["a number", 4],
  ])("dcc as %s", (_, value) => {
    expect(dccOf({ ...done(), dcc: value })).toBeNull();
  });

  it("for another version of the checklist", () => {
    expect(dccOf(done((d) => (d.dcc.checklist_version = "dcc-v5")))).toBeNull();
  });

  it("with no version of the checklist", () => {
    expect(
      dccOf(
        done((d) => delete (d.dcc as Partial<Done["dcc"]>).checklist_version),
      ),
    ).toBeNull();
  });

  it.each(["analysis_id", "file_id", "analyzed_at"] as const)(
    "with no %s in its source",
    (key) => {
      expect(
        dccOf(
          done((d) => delete (d.dcc.source as Partial<typeof SOURCE>)[key]),
        ),
      ).toBeNull();
    },
  );

  it("with an analyzed_at that isn't a time", () => {
    expect(
      dccOf(done((d) => (d.dcc.source.analyzed_at = "yesterday"))),
    ).toBeNull();
  });

  it("with in_draft that isn't a list", () => {
    expect(
      dccOf(done((d) => ((d.dcc as Record<string, unknown>).in_draft = {}))),
    ).toBeNull();
  });

  it("with suggestions that aren't a list", () => {
    expect(
      dccOf(
        done((d) => ((d.dcc as Record<string, unknown>).suggestions = "none")),
      ),
    ).toBeNull();
  });

  it("with no source at all", () => {
    expect(
      dccOf(done((d) => delete (d.dcc as Partial<Done["dcc"]>).source)),
    ).toBeNull();
  });

  it("an empty in_draft and suggestions is a real analysis that found nothing", () => {
    const dcc = dccOf(
      done((d) => {
        d.dcc.in_draft = [];
        d.dcc.suggestions = [];
      }),
    );
    expect(dcc).toEqual({ source: SOURCE, in_draft: [], suggestions: [] });
  });

  it.each([undefined, null, 1, "x", [], { dcc: 1, provenance: 1 }])(
    "throws nothing on %j",
    (value) => {
      expect(() =>
        readProposalAnalysis(
          value as unknown as { dcc?: unknown; provenance?: unknown },
        ),
      ).not.toThrow();
    },
  );
});

describe("provenance keeps only entries in the contract's shape", () => {
  it("drops each bad entry and keeps the rest", () => {
    const read = readProposalAnalysis({
      provenance: {
        title: { source: "none" },
        description: { source: "maybe" },
        language: { source: "proposal", quote: 7 },
        begin_date: "proposal",
        end_date: { source: "proposal", quote: "From May", section: "Plan" },
      },
    });
    expect(read.provenance).toEqual({
      title: { source: "none" },
      end_date: { source: "proposal", quote: "From May", section: "Plan" },
    });
  });

  it.each([null, [], "x", 3])("provenance as %j gives none", (value) => {
    expect(readProposalAnalysis({ provenance: value }).provenance).toEqual({});
  });
});

describe("an item counts as in the draft only when every path is quoted from the proposal", () => {
  const inDraft = (entry: unknown, provenance?: Record<string, unknown>) =>
    dccOf(
      done((d) => {
        (d.dcc as Record<string, unknown>).in_draft = [entry];
        if (provenance) (d as Record<string, unknown>).provenance = provenance;
      }),
    )!.in_draft;

  it("a path the model guessed", () => {
    expect(
      inDraft(
        {
          item_id: "4.1",
          draft_paths: ["ethical_issues_exist"],
          option_id: "d",
        },
        { ethical_issues_exist: { source: "none" } },
      ),
    ).toEqual([]);
  });

  it("a path with no provenance", () => {
    expect(
      inDraft({ item_id: "4.1", draft_paths: ["language"], option_id: "d" }),
    ).toEqual([]);
  });

  it("a path from the proposal with no quote", () => {
    expect(
      inDraft(
        {
          item_id: "4.1",
          draft_paths: ["ethical_issues_exist"],
          option_id: "d",
        },
        { ethical_issues_exist: { source: "proposal", section: "2.3" } },
      ),
    ).toEqual([]);
  });

  it("a path from the proposal with a blank quote", () => {
    expect(
      inDraft(
        {
          item_id: "4.1",
          draft_paths: ["ethical_issues_exist"],
          option_id: "d",
        },
        { ethical_issues_exist: { source: "proposal", quote: "   " } },
      ),
    ).toEqual([]);
  });

  it("one good path and one guessed", () => {
    expect(
      inDraft({
        item_id: "4.1",
        draft_paths: ["ethical_issues_exist", "title"],
        option_id: "d",
      }),
    ).toEqual([]);
  });

  it("no paths", () => {
    expect(
      inDraft({ item_id: "4.1", draft_paths: [], option_id: "d" }),
    ).toEqual([]);
  });

  it("an item not on the checklist", () => {
    expect(
      inDraft({
        item_id: "9.9",
        draft_paths: ["ethical_issues_exist"],
        option_id: "d",
      }),
    ).toEqual([]);
  });

  it("an option the item doesn't have", () => {
    expect(
      inDraft({
        item_id: "4.1",
        draft_paths: ["ethical_issues_exist"],
        option_id: "z",
      }),
    ).toEqual([]);
  });

  it("an item confirmed without an option is kept", () => {
    expect(
      inDraft(
        { item_id: "1.2", draft_paths: ["title"] },
        { title: { source: "proposal", quote: "Rice genomes" } },
      ),
    ).toEqual([{ item_id: "1.2", draft_paths: ["title"] }]);
  });

  it("a second entry for the same item is dropped", () => {
    const list = dccOf(
      done((d) => {
        (d.dcc as Record<string, unknown>).in_draft = [
          {
            item_id: "4.1",
            draft_paths: ["ethical_issues_exist"],
            option_id: "d",
          },
          {
            item_id: "4.1",
            draft_paths: ["ethical_issues_exist"],
            option_id: "a",
          },
        ];
      }),
    )!.in_draft;
    expect(list).toEqual([
      { item_id: "4.1", draft_paths: ["ethical_issues_exist"], option_id: "d" },
    ]);
  });
});

describe("a suggestion counts only with an option, a quote and a section", () => {
  const suggestions = (entry: Record<string, unknown>) =>
    dccOf(
      done((d) => {
        (d.dcc as Record<string, unknown>).suggestions = [entry];
      }),
    )!.suggestions;
  const good = {
    item_id: "5.1",
    recommended_option_id: "a",
    quote: QUOTE_STORAGE,
    section: SECTION_STORAGE,
  };

  it.each(["quote", "section", "recommended_option_id", "item_id"])(
    "with no %s",
    (key) => {
      const entry: Record<string, unknown> = { ...good };
      delete entry[key];
      expect(suggestions(entry)).toEqual([]);
    },
  );

  it.each(["quote", "section"])("with a blank %s", (key) => {
    expect(suggestions({ ...good, [key]: "  " })).toEqual([]);
  });

  it("for an item not on the checklist", () => {
    expect(suggestions({ ...good, item_id: "9.9" })).toEqual([]);
  });

  it("naming an option the item doesn't have", () => {
    expect(suggestions({ ...good, recommended_option_id: "z" })).toEqual([]);
  });

  it("with its own options on an item that writes to the plan keeps only the registry's", () => {
    expect(
      suggestions({
        ...good,
        item_id: "4.1",
        recommended_option_id: "d",
        options: [
          {
            id: "x",
            label: { th: "เอง", en: "Own" },
            summary: { th: "ทางเลือกของ AI", en: "The AI's own" },
            pros: [],
            cons: [],
          },
        ],
      }),
    ).toEqual([{ ...good, item_id: "4.1", recommended_option_id: "d" }]);
  });

  it("recommending its own option on an item that writes to the plan", () => {
    expect(
      suggestions({
        ...good,
        item_id: "4.1",
        recommended_option_id: "x",
        options: [
          {
            id: "x",
            label: { th: "เอง", en: "Own" },
            summary: { th: "ทางเลือกของ AI", en: "The AI's own" },
            pros: [],
            cons: [],
          },
        ],
      }),
    ).toEqual([]);
  });

  it("recommending its own option on an item that doesn't write", () => {
    const own = {
      id: "x",
      label: { th: "เก็บที่คณะ", en: "Kept by the faculty" },
      summary: { th: "ใช้เซิร์ฟเวอร์ของคณะ", en: "The faculty's server" },
      pros: [{ th: "มีอยู่แล้ว", en: "Already there" }],
      cons: [],
    };
    expect(
      suggestions({ ...good, recommended_option_id: "x", options: [own] }),
    ).toEqual([{ ...good, recommended_option_id: "x", options: [own] }]);
  });

  it.each(["summary", "pros", "cons"])(
    "its own options with no %s are not used",
    (key) => {
      const own: Record<string, unknown> = {
        id: "x",
        label: { th: "เก็บที่คณะ", en: "Kept by the faculty" },
        summary: { th: "ใช้เซิร์ฟเวอร์ของคณะ", en: "The faculty's server" },
        pros: [],
        cons: [],
      };
      delete own[key];
      expect(
        suggestions({ ...good, recommended_option_id: "x", options: [own] }),
      ).toEqual([]);
    },
  );

  it("its own options that write to the plan are not used", () => {
    const own = {
      id: "x",
      label: { th: "เก็บที่คณะ", en: "Kept by the faculty" },
      summary: { th: "ใช้เซิร์ฟเวอร์ของคณะ", en: "The faculty's server" },
      pros: [],
      cons: [],
      writes: [{ target: "plan", field: "title", value: "x" }],
    };
    expect(
      suggestions({ ...good, recommended_option_id: "x", options: [own] }),
    ).toEqual([]);
  });

  it("its own options missing English are not used", () => {
    expect(
      suggestions({
        ...good,
        recommended_option_id: "x",
        options: [{ id: "x", label: { th: "เก็บที่คณะ" } }],
      }),
    ).toEqual([]);
  });

  it("a second suggestion for the same item is dropped", () => {
    const list = dccOf(
      done((d) => {
        (d.dcc as Record<string, unknown>).suggestions = [
          good,
          { ...good, recommended_option_id: "b" },
        ];
      }),
    )!.suggestions;
    expect(list).toEqual([good]);
  });

  it("an item both in the draft and suggested keeps both", () => {
    const dcc = dccOf(
      done((d) => {
        (d.dcc as Record<string, unknown>).suggestions = [
          { ...good, item_id: "4.1", recommended_option_id: "a" },
        ];
      }),
    )!;
    expect(dcc.in_draft.map((e) => e.item_id)).toEqual(["4.1"]);
    expect(dcc.suggestions.map((e) => e.item_id)).toEqual(["4.1"]);
  });
});
