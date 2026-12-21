import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DmpReview } from "@/components/dmp/DmpReview";
import { useLocaleStore } from "@/i18n";
import {
  PROTECTION_LEVELS,
  SECURITY_CLASSIFICATION_LEVELS,
} from "@/schemas/madmp/vocabularies";

/**
 * An output's protection level and security classification in the plan
 * summary. Under the institution's own scheme the stored value is "other",
 * lower case, and the scheme and level the person typed are what's shown.
 * Every other stored value is shown as it is.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useLocaleStore.setState({ locale: "en" });
});

const show = (dataset: Record<string, unknown>) => {
  const draft = {
    title: "Plan",
    dataset: [
      {
        dataset_id: "d1",
        type: "raw",
        title: "Reef samples",
        status: "planned",
        access: "open",
        personal_data: "no",
        sensitive_data: "no",
        keyword: [],
        distribution: [],
        schema_fields: [],
        ...dataset,
      },
    ],
  };
  act(() =>
    root.render(
      <MemoryRouter>
        <DmpReview draft={draft as never} />
      </MemoryRouter>,
    ),
  );
  return draft;
};
/** What's shown under a label. */
const field = (label: string) =>
  [...host.querySelectorAll("dt")].find((dt) => dt.textContent === label)
    ?.nextElementSibling?.textContent;

const fields = [
  {
    key: "protection_level",
    en: "Protection",
    th: "การคุ้มครอง",
    levels: PROTECTION_LEVELS,
  },
  {
    key: "security_classification_level",
    en: "Security",
    th: "ชั้นความลับ",
    levels: SECURITY_CLASSIFICATION_LEVELS,
  },
];

for (const { key, en, th, levels } of fields)
  describe(key, () => {
    const own = (scheme?: string, level?: string) => ({
      [key]: "other",
      [`${key}_other_nomenclature`]: scheme,
      [`${key}_other`]: level,
    });

    for (const [locale, label] of [
      ["en", en],
      ["th", th],
    ] as const) {
      it(`own scheme, in ${locale}: the scheme and level typed`, () => {
        useLocaleStore.setState({ locale });
        show(own("Mahidol data classification", "Level 2"));
        expect(field(label)).toBe("Mahidol data classification: Level 2");
      });

      it(`own scheme, in ${locale}: only one of the two typed`, () => {
        useLocaleStore.setState({ locale });
        show(own(undefined, "Level 2"));
        expect(field(label)).toBe("Level 2");
        show(own("Mahidol data classification", "  "));
        expect(field(label)).toBe("Mahidol data classification");
      });

      it(`every other value, in ${locale}: as stored`, () => {
        useLocaleStore.setState({ locale });
        for (const value of [
          ...levels.filter((l) => l !== "other"),
          "Standard", // from before maDMP v3.0
        ]) {
          // Typed before another level was picked: no longer what applies.
          show({ ...own("Old scheme", "Old level"), [key]: value });
          expect(field(label)).toBe(value);
        }
      });
    }

    it("own scheme, nothing typed yet: says other, in each language", () => {
      show(own());
      expect(field(en)).toBe("other");
      act(() => useLocaleStore.getState().setLocale("th"));
      expect(field(th)).toBe("อื่น ๆ");
    });

    it("no value: not provided", () => {
      show({});
      expect(field(en)).toBe("Not provided");
    });

    it("an older plan's capital Other is read the same way", () => {
      show({ ...own("Mahidol", "Level 2"), [key]: "Other" });
      expect(field(en)).toBe("Mahidol: Level 2");
    });

    it("showing it leaves the plan's values alone", () => {
      const before = own("Mahidol", "Level 2");
      const draft = show({ ...before });
      expect(draft.dataset[0]).toMatchObject(before);
    });
  });
