import { afterEach, describe, expect, it } from "vitest";
import { messages, translate, useLocaleStore, type MessageKey } from "@/i18n";
import {
  COMPARED_KEYS,
  FIELD_LABELS,
  NOT_SET,
  diffPlans,
  fieldLabel,
  type FieldChange,
} from "@/config/plan-diff";
import type { DmpDraft } from "@/types/dmp";

/**
 * Changes in words, in the chosen language (D1).
 *
 * A change's label is data: the server works it out too and keeps it with
 * the version, in English. So the label is left as it is, and the page
 * words the change from what it touches. In English that must give exactly
 * the stored label, for every kind of change there is; when it wouldn't
 * (a label worded some other way), the stored label is shown as it is.
 */
const words = () => import("@/config/changeWords");
const THAI = /[\u0E00-\u0E7F]/;
const exists = (key: string) =>
  Object.prototype.hasOwnProperty.call(messages, key);
afterEach(() => useLocaleStore.setState({ locale: "en" }));

/** One change of every kind: each compared field, list entries changed, added and removed. */
const everyChange = (): FieldChange[] => {
  const one = (key: string) => ({ [key]: `old ${key}` });
  const two = (key: string) => ({ [key]: `new ${key}` });
  const dmp = COMPARED_KEYS.dmp.flatMap((key) =>
    diffPlans(one(key) as DmpDraft, two(key) as DmpDraft),
  );
  const dataset = COMPARED_KEYS.dataset.flatMap((key) =>
    diffPlans(
      {
        dataset: [{ dataset_id: "a" }, { dataset_id: "d", ...one(key) }],
      } as unknown as DmpDraft,
      {
        dataset: [{ dataset_id: "a" }, { dataset_id: "d", ...two(key) }],
      } as unknown as DmpDraft,
    ),
  );
  const contributorKeys = [
    "title",
    "name",
    "surname",
    "role",
    "email",
    "orcid",
    "is_contact",
    "user_id",
  ];
  const costKeys = ["title", "description", "value", "currency_code"];
  const listed = (list: string, id: string, keys: string[]) =>
    keys.flatMap((key) =>
      diffPlans(
        {
          [list]: [{ [id]: "x" }, { [id]: "y", ...one(key) }],
        } as unknown as DmpDraft,
        {
          [list]: [{ [id]: "x" }, { [id]: "y", ...two(key) }],
        } as unknown as DmpDraft,
      ),
    );
  const addedRemoved = diffPlans(
    {
      dataset: [
        { dataset_id: "gone", title: "Old survey" },
        { dataset_id: "gone2" },
      ],
      contributor: [
        { contributor_id: "c-gone", name: "Somchai", surname: "Dee" },
        { contributor_id: "c-gone2" },
      ],
      cost: [{ cost_id: "k-gone", title: "Storage" }, { cost_id: "k-gone2" }],
    } as unknown as DmpDraft,
    {
      dataset: [
        { dataset_id: "new", title: "New survey" },
        { dataset_id: "new2" },
      ],
      contributor: [
        { contributor_id: "c-new", title: "Dr.", name: "Malee" },
        { contributor_id: "c-new2" },
      ],
      cost: [{ cost_id: "k-new", title: "Travel" }, { cost_id: "k-new2" }],
    } as unknown as DmpDraft,
  );
  return [
    ...dmp,
    ...dataset,
    ...listed("contributor", "contributor_id", contributorKeys),
    ...listed("cost", "cost_id", costKeys),
    ...addedRemoved,
  ];
};

describe("every kind of change, in English, reads exactly as stored", () => {
  it("covers every kind: plan fields, output fields, list fields, added and removed", () => {
    const ops = new Set(
      everyChange().map((c) => `${c.target?.list ?? "plan"}:${c.target?.op}`),
    );
    expect([...ops].sort()).toEqual(
      [
        "plan:set",
        "dataset:set",
        "dataset:add",
        "dataset:remove",
        "contributor:set",
        "contributor:add",
        "contributor:remove",
        "cost:set",
        "cost:add",
        "cost:remove",
      ].sort(),
    );
    expect(everyChange().length).toBeGreaterThan(40);
  });

  it("each change's words are its stored label", async () => {
    const { changeLabel } = await words();
    const say = (key: MessageKey, vars?: Record<string, string | number>) =>
      translate(key, vars);
    const different = everyChange()
      .map((c) => [c.label, changeLabel(c, say)])
      .filter(([stored, worded]) => stored !== worded);
    expect(different).toEqual([]);
  });
});

describe("in Thai, every kind of change in Thai", () => {
  it("each change is worded in Thai, its own names kept", async () => {
    const { changeLabel } = await words();
    useLocaleStore.setState({ locale: "th" });
    const say = (key: MessageKey, vars?: Record<string, string | number>) =>
      translate(key, vars);
    const notThai = everyChange()
      .map((c) => changeLabel(c, say))
      .filter((text) => {
        const rest = text
          .replace(
            /Old survey|New survey|Storage|Travel|Somchai Dee|Dr\. Malee/g,
            " ",
          )
          // "schema" is the technical term the editor's Thai uses too.
          .replace(/\bschema\b/g, " ")
          .replace(/\b[A-Z]{2,}\b/g, " ");
        return !THAI.test(text) || /[A-Za-z]{2,}/.test(rest);
      });
    expect(notThai).toEqual([]);
  });

  it("an entry's number and name go into the words", async () => {
    const { changeLabel } = await words();
    useLocaleStore.setState({ locale: "th" });
    const say = (key: MessageKey, vars?: Record<string, string | number>) =>
      translate(key, vars);
    const label = (stored: string) => {
      const change = everyChange().find((c) => c.label === stored);
      expect(change, stored).toBeTruthy();
      return changeLabel(change as FieldChange, say);
    };
    expect(label("Research output 2: Access")).toBe(
      `${translate("changeWords.output" as MessageKey, { number: 2 })}: ${translate("changeField.access" as MessageKey)}`,
    );
    expect(label("Contributor added: Dr. Malee")).toBe(
      translate("changeWords.contributorAdded" as MessageKey, {
        name: "Dr. Malee",
      }),
    );
    expect(label("Cost item removed: Storage")).toBe(
      translate("changeWords.costRemoved" as MessageKey, { name: "Storage" }),
    );
    expect(label("Research output added: New survey")).toBe(
      translate("changeWords.outputAdded" as MessageKey, {
        name: "New survey",
      }),
    );
  });
});

describe("a label worded some other way is shown as it is", () => {
  it("in both languages", async () => {
    const { changeLabel } = await words();
    const say = (key: MessageKey, vars?: Record<string, string | number>) =>
      translate(key, vars);
    const stored: FieldChange = {
      path: "title",
      target: { field: "title", op: "set" },
      label: "Project title (renamed)",
      from: "a",
      to: "b",
      edit_type: "minor",
    };
    expect(changeLabel(stored, say)).toBe("Project title (renamed)");
    useLocaleStore.setState({ locale: "th" });
    expect(changeLabel(stored, say)).toBe("Project title (renamed)");
  });

  it("a change stored before targets existed: worded from its path when it matches", async () => {
    const { changeLabel } = await words();
    useLocaleStore.setState({ locale: "th" });
    const say = (key: MessageKey, vars?: Record<string, string | number>) =>
      translate(key, vars);
    const old = (path: string, label: string): FieldChange => ({
      path,
      label,
      from: "a",
      to: "b",
      edit_type: "major",
    });
    expect(
      changeLabel(old("dataset[0].access", "Research output 1: Access"), say),
    ).toBe(
      `${translate("changeWords.output" as MessageKey, { number: 1 })}: ${translate("changeField.access" as MessageKey)}`,
    );
    expect(changeLabel(old("title", "Title"), say)).toBe(
      translate("changeField.title" as MessageKey),
    );
    // Added or removed, without a target to say which: as stored.
    expect(
      changeLabel(old("dataset[0]", "Research output added: X"), say),
    ).toBe("Research output added: X");
  });
});

describe("field names", () => {
  it("every field a change can name has a name in both languages, the English as before", () => {
    const keys = [
      ...Object.keys(FIELD_LABELS),
      ...COMPARED_KEYS.dmp,
      ...COMPARED_KEYS.dataset,
      "preservation.statement",
    ];
    const missing = [...new Set(keys)].filter(
      (key) => !exists(`changeField.${key}`),
    );
    expect(missing).toEqual([]);
    for (const key of new Set(keys))
      expect(messages[`changeField.${key}` as MessageKey].en, key).toBe(
        fieldLabel(key),
      );
  });

  it("fieldLabel follows the language (conflicts name fields with it)", () => {
    expect(fieldLabel("preservation.repository")).toBe("Repository");
    useLocaleStore.setState({ locale: "th" });
    expect(fieldLabel("preservation.repository")).toMatch(THAI);
    // A field with no name of its own reads as its key, made readable.
    expect(fieldLabel("some_new_field")).toBe("Some new field");
  });
});

describe("a value that isn't set", () => {
  it("reads in the chosen language; real values as they are", async () => {
    const { changeSide } = await words();
    const say = (key: MessageKey, vars?: Record<string, string | number>) =>
      translate(key, vars);
    expect(changeSide(NOT_SET, say)).toBe("Not set");
    expect(changeSide("open", say)).toBe("open");
    useLocaleStore.setState({ locale: "th" });
    expect(changeSide(NOT_SET, say)).toMatch(THAI);
    expect(changeSide("open", say)).toBe("open");
  });
});

describe("an entry with no name of its own", () => {
  it("its stand-in name reads in the chosen language, in its label and its sides", async () => {
    const { changeLabel, changeSides } = await import("@/config/changeWords");
    const say = (key: MessageKey, vars?: Record<string, string | number>) =>
      translate(key, vars);
    const added = everyChange().find(
      (c) => c.label === "Research output added: Untitled",
    ) as FieldChange;
    const removed = everyChange().find(
      (c) => c.label === "Contributor removed: Unnamed",
    ) as FieldChange;
    expect(changeSides(added, say)).toEqual(["Not set", "Untitled"]);
    expect(changeSides(removed, say)).toEqual(["Unnamed", "Not set"]);
    useLocaleStore.setState({ locale: "th" });
    expect(changeLabel(added, say)).toBe(
      translate("changeWords.outputAdded" as MessageKey, {
        name: translate("changeWords.untitled" as MessageKey),
      }),
    );
    expect(changeSides(added, say)).toEqual([
      translate("changeWords.notSet" as MessageKey),
      translate("changeWords.untitled" as MessageKey),
    ]);
    expect(changeSides(removed, say)).toEqual([
      translate("changeWords.unnamed" as MessageKey),
      translate("changeWords.notSet" as MessageKey),
    ]);
  });

  it("a field whose value is 'Untitled' is the person's own value, as it is", async () => {
    const { changeSides } = await import("@/config/changeWords");
    const say = (key: MessageKey, vars?: Record<string, string | number>) =>
      translate(key, vars);
    useLocaleStore.setState({ locale: "th" });
    const [renamed] = diffPlans(
      { title: "Untitled" } as DmpDraft,
      { title: "Reef" } as DmpDraft,
    );
    expect(changeSides(renamed, say)).toEqual(["Untitled", "Reef"]);
  });
});

describe("the same field named for where it is", () => {
  it("a contributor's title is a title of address; a cost item's title, the item's name", async () => {
    const { changeLabel } = await words();
    useLocaleStore.setState({ locale: "th" });
    const say = (key: MessageKey, vars?: Record<string, string | number>) =>
      translate(key, vars);
    const of = (stored: string) =>
      changeLabel(
        everyChange().find((c) => c.label === stored) as FieldChange,
        say,
      );
    expect(of("Contributor 2: Title")).toBe(
      `${translate("changeWords.contributor" as MessageKey, { number: 2 })}: ${translate("changeField.contributor.title" as MessageKey)}`,
    );
    expect(of("Cost item 2: Title")).toBe(
      `${translate("changeWords.cost" as MessageKey, { number: 2 })}: ${translate("changeField.cost.title" as MessageKey)}`,
    );
    expect(of("Research output 2: Title")).toBe(
      `${translate("changeWords.output" as MessageKey, { number: 2 })}: ${translate("changeField.title" as MessageKey)}`,
    );
    expect(translate("changeField.contributor.title" as MessageKey)).not.toBe(
      translate("changeField.title" as MessageKey),
    );
  });
});

describe("a change whose target and path disagree is shown as stored", () => {
  const say = (key: MessageKey, vars?: Record<string, string | number>) =>
    translate(key, vars);
  const odd = (
    path: string,
    target: FieldChange["target"],
    label: string,
  ): FieldChange => ({
    path,
    target,
    label,
    from: "a",
    to: "b",
    edit_type: "major",
  });

  it("an entry's field named one way by its target and another by its path", async () => {
    const { changeLabel } = await words();
    useLocaleStore.setState({ locale: "th" });
    const change = odd(
      "dataset[0].keyword",
      { list: "dataset", id: "d", field: "access", op: "set" },
      "Research output 1: Access",
    );
    expect(changeLabel(change, say)).toBe("Research output 1: Access");
  });

  it("a plan field whose path isn't the field", async () => {
    const { changeLabel } = await words();
    useLocaleStore.setState({ locale: "th" });
    const change = odd("dataset[0]", { field: "title", op: "set" }, "Title");
    expect(changeLabel(change, say)).toBe("Title");
  });
});
