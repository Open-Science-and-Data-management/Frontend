import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import { http, setAccessToken } from "@/api/http";
import { DatasetCard } from "@/components/dmp/DatasetCard";
import { GeneralSection } from "@/components/dmp/GeneralSection";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { useLocale, useLocaleStore } from "@/i18n";
import { PROTECTION_LEVELS } from "@/schemas/madmp/vocabularies";
import { LANGUAGE_CODES } from "@/schemas/shared";
import { useDmpStore } from "@/store/dmpStore";
import type { Dataset } from "@/types/dataset";

/**
 * The plan's language and its protection levels are named in the chosen
 * language, but what's stored and sent is the same code or level either way.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const store = () => useDmpStore.getState();
const speak = (locale: "en" | "th") =>
  act(() => useLocaleStore.getState().setLocale(locale));

/** The open plan's own editor parts, drawn from the store as in the editor. */
const Parts = () => {
  useLocale();
  const datasets = useDmpStore((s) => s.draft.dataset) as Dataset[] | undefined;
  return (
    <>
      <GeneralSection />
      {datasets?.map((d) => (
        <DatasetCard key={d.dataset_id} dataset={d} />
      ))}
    </>
  );
};
const show = () =>
  act(async () =>
    root.render(
      <ConfirmProvider>
        <MemoryRouter initialEntries={["/dmp/dmp-1/edit"]}>
          <Routes>
            <Route path="/dmp/:dmpId/edit" element={<Parts />} />
          </Routes>
        </MemoryRouter>
      </ConfirmProvider>,
    ),
  );

const picker = () => host.querySelector<HTMLSelectElement>("#language")!;
const protection = () =>
  host.querySelector<HTMLSelectElement>("select[id^=protection-]")!;
/** The languages offered: every option but the "Select…" one. */
const offered = () =>
  [...picker().options].filter((o) => o.value).map((o) => [o.value, o.text]);
const choose = (select: HTMLSelectElement, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      "value",
    )!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });

/** The list as it was built before it could be in Thai. */
const englishBefore = () => {
  const names = new Intl.DisplayNames(["en"], { type: "language" });
  return LANGUAGE_CODES.flatMap((code) => {
    const label = names.of(code);
    return label && label !== code ? [{ code, label }] : [];
  })
    .sort((a, b) => a.label.localeCompare(b.label))
    .map((o) => [o.code, `${o.label} (${o.code})`]);
};

/** A browser that has no name for these codes, in these languages. */
const lacking = (missing: Record<string, string[]>) => {
  const Real = Intl.DisplayNames;
  vi.spyOn(Intl, "DisplayNames").mockImplementation(function (
    locales: string[],
    options: Intl.DisplayNamesOptions,
  ) {
    const real = new Real(locales, options);
    return {
      of: (code: string) =>
        missing[locales[0]]?.includes(code) ? code : real.of(code),
    };
  } as never);
};

const put = () => vi.mocked(http.put);
const openPlan = async (draft: object) => {
  const plan = {
    dmp_id: "dmp-1",
    title: "Reef plan",
    status: "draft",
    plan_mode: "institutional",
    active_version: null,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    archived_at: null,
    researcher: { user_id: "u1", name: "Aran" },
    draft: { title: "Reef plan", ...draft },
    draft_revision: 3,
    versions: [],
  } as unknown as ServerDmp;
  vi.spyOn(dmpsApi, "get").mockResolvedValue(plan);
  store().openDmp("dmp-1");
  await vi.waitFor(() => expect(store().opening).toBe(false));
};
/** The draft in the last request to save it. */
const lastSent = async () => {
  await act(async () => void (await store().flushDraft("dmp-1")));
  const [path, body] = put().mock.calls.at(-1) as [
    string,
    { draft: { language?: string; dataset?: Dataset[] } },
  ];
  expect(path).toBe("/dmps/dmp-1/draft");
  // As it goes over the wire.
  return JSON.parse(JSON.stringify(body)).draft;
};

beforeEach(() => {
  localStorage.clear();
  setAccessToken("x");
  vi.spyOn(http, "put").mockResolvedValue({
    draft_revision: 4,
    draft: {},
  } as never);
  vi.spyOn(dmpsApi, "list").mockResolvedValue([]);
  useDmpStore.setState({ openDmpId: null, dmps: [], draft: {} } as never);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  store().abandonUnsaved();
  useDmpStore.setState({ openDmpId: null, dmps: [], draft: {} } as never);
  setAccessToken(null);
  vi.restoreAllMocks();
});

describe("the plan's language, by name", () => {
  it("in English: the same names in the same order as before", async () => {
    await openPlan({ language: "th" });
    await show();
    expect(offered()).toEqual(englishBefore());
    expect(offered()).toContainEqual(["th", "Thai (th)"]);
  });

  it("in Thai: every one named in Thai, none missing, in Thai order", async () => {
    speak("th");
    await openPlan({ language: "th" });
    await show();
    const list = offered();
    expect(list).toContainEqual(["th", "ไทย (th)"]);
    expect(list).toContainEqual(["en", "อังกฤษ (en)"]);
    expect(list.map(([code]) => code).sort()).toEqual(
      englishBefore()
        .map(([code]) => code)
        .sort(),
    );
    const names = list.map(([code, text]) => text.replace(` (${code})`, ""));
    expect(names.filter((n) => /[A-Za-z]/.test(n))).toEqual([]);
    expect(names).toEqual([...names].sort(new Intl.Collator("th").compare));
  });

  it("follows a change of language, and what's chosen stays chosen", async () => {
    await openPlan({ language: "ja" });
    await show();
    const picked = () => picker().selectedOptions[0].text;
    expect(picked()).toBe("Japanese (ja)");
    speak("th");
    expect(picked()).toBe("ญี่ปุ่น (ja)");
    expect(picker().value).toBe("ja");
    speak("en");
    expect(picked()).toBe("Japanese (ja)");
    expect(offered()).toEqual(englishBefore());
    // Looking at it in another language isn't an edit.
    expect(store().draft.language).toBe("ja");
    await act(async () => void (await store().flushDraft("dmp-1")));
    expect(http.put).not.toHaveBeenCalled();
  });

  it("a language the browser can't name in Thai is still offered, in English", async () => {
    lacking({ th: ["ja"] });
    speak("th");
    await openPlan({ language: "th" });
    await show();
    expect(offered()).toContainEqual(["ja", "Japanese (ja)"]);
    expect(offered()).toHaveLength(englishBefore().length);
  });

  it.each(["en", "th"] as const)(
    "in %s: a saved language with no name at all stays chosen, by its code",
    async (locale) => {
      lacking({ en: ["aa"], th: ["aa"] });
      speak(locale);
      await openPlan({ language: "aa" });
      await show();
      expect(picker().value).toBe("aa");
      expect(offered()[0]).toEqual(["aa", "aa"]);
    },
  );

  it.each(["en", "th"] as const)(
    "in %s: the code is what's stored and sent",
    async (locale) => {
      speak(locale);
      await openPlan({ language: "th" });
      await show();
      await choose(picker(), "ja");
      expect(store().draft.language).toBe("ja");
      expect((await lastSent()).language).toBe("ja");
    },
  );
});

describe("the protection level", () => {
  const dataset = {
    dataset_id: "d1",
    type: "raw",
    title: "Reef samples",
    status: "planned",
    access: "open",
    domain: "generic",
    domain_metadata: {},
    protection_level: "unknown",
    keyword: [],
    distribution: [],
    preservation: { doi_requested: false },
    schema_fields: [],
  };

  for (const locale of ["en", "th"] as const)
    it(`in ${locale}: levels keep their own names, and are stored and sent as such`, async () => {
      speak(locale);
      await openPlan({ dataset: [dataset] });
      await show();
      const levels = [...protection().options].filter((o) => o.value);
      expect(levels.map((o) => o.value)).toEqual([...PROTECTION_LEVELS]);
      expect(levels.map((o) => o.text)).toEqual([...PROTECTION_LEVELS]);
      for (const level of ["not protected", "Protected B", "other"]) {
        await choose(protection(), level);
        expect(store().draft.dataset?.[0].protection_level).toBe(level);
        expect((await lastSent()).dataset[0].protection_level).toBe(level);
      }
    });

  it("a level from the earlier scale is given no meaning", async () => {
    speak("th");
    await openPlan({ dataset: [{ ...dataset, protection_level: "Standard" }] });
    await show();
    expect(host.textContent).not.toContain("หากเปิดเผย");
    expect(host.textContent).not.toContain("ยังไม่ได้ประเมิน");
  });
});
