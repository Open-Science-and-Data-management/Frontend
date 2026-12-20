import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QuotaBar, QuotaIndicator } from "@/components/ui/quota-indicator";
import { AiChatPanel } from "@/components/dmp/AiChatPanel";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { AiImproveForm } from "@/components/dmp/AiImproveForm";
import { RegenerateTasksDialog } from "@/components/task/RegenerateTasksDialog";
import { useLocaleStore } from "@/i18n";
import type { DmpRecord } from "@/store/dmpStore";
import { useQuotaStore } from "@/store/quotaStore";
import { englishDates, gregorianYears, thaiDates } from "@/test/dateWords";
import englishBefore from "./quotaEnglish.fixture.json";

/**
 * The AI token meter in the chosen language: the pill on Home and Upload
 * (QuotaIndicator), the bar in the header (QuotaBar), their tooltips, and
 * the token count where the editor asks the AI to improve a plan.
 *
 * In English every word is as before (quotaEnglish.fixture.json, recorded
 * from the code before this change); in Thai every word is Thai, in the same
 * places; the reset date reads the Thai way (Buddhist Era year).
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const RECORD = process.env.WRITE_QUOTA_FIXTURE === "1";
const THAI = /[\u0E00-\u0E7F]/;
const RESETS = new Date(2026, 3, 1);

let host: HTMLDivElement;
let root: Root;

const seen = () => {
  const out: string[] = [];
  const walk = (el: Element) => {
    if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return;
    for (const a of ["aria-label", "title", "placeholder"]) {
      const v = el.getAttribute(a);
      if (v) out.push(`${a}:${v}`);
    }
    let run = "";
    const flush = () => {
      const t = run.replace(/\s+/g, " ").trim();
      if (t) out.push(`text:${t}`);
      run = "";
    };
    el.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) run += node.textContent ?? "";
      else if (node instanceof Element) {
        flush();
        walk(node);
      }
    });
    flush();
  };
  walk(document.body);
  return out;
};

/** English left once acronyms (AI) are taken out. */
const englishIn = (entry: string) =>
  /[A-Za-z]{2,}/.test(
    entry.slice(entry.indexOf(":") + 1).replace(/\b[A-Z]{2,}\b/g, " "),
  );
const notThai = (entries: string[]) => entries.filter(englishIn);

const show = (element: React.ReactElement) =>
  act(async () =>
    root.render(
      <ConfirmProvider>
        <MemoryRouter initialEntries={["/dmp/dmp-1/edit"]}>
          <Routes>
            <Route path="/dmp/:dmpId/edit" element={element} />
          </Routes>
        </MemoryRouter>
      </ConfirmProvider>,
    ),
  );
const quota = (used: number, limit: number, resets_at: Date | null = null) =>
  useQuotaStore.setState({
    quota: { used, limit, resets_at },
    status: "ready",
  } as never);
const status = (value: "loading" | "error") =>
  useQuotaStore.setState({ quota: null, status: value } as never);

/** Hover the meter: its tooltip opens (after its short delay). */
const openTooltip = async () => {
  const trigger = host.querySelector("[data-state]") as HTMLElement;
  await act(async () => {
    trigger.dispatchEvent(
      new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }),
    );
  });
  await vi.waitFor(() =>
    expect(document.body.querySelector("[role=tooltip]")).not.toBeNull(),
  );
};

const states: Record<string, () => Promise<void>> = {
  "pill, loading": async () => {
    status("loading");
    await show(<QuotaIndicator />);
  },
  "pill, unavailable": async () => {
    status("error");
    await show(<QuotaIndicator />);
  },
  "pill, plenty left, resets on a date": async () => {
    quota(100, 1000, RESETS);
    await show(<QuotaIndicator />);
    await openTooltip();
  },
  "pill, running low, no reset date": async () => {
    quota(850, 1000);
    await show(<QuotaIndicator />);
    await openTooltip();
  },
  "pill, none left": async () => {
    quota(1000, 1000);
    await show(<QuotaIndicator />);
  },
  "pill, no limit": async () => {
    quota(5000, 0);
    await show(<QuotaIndicator />);
    await openTooltip();
  },
  "bar, loading": async () => {
    status("loading");
    await show(<QuotaBar />);
  },
  "bar, unavailable": async () => {
    status("error");
    await show(<QuotaBar />);
  },
  "bar, plenty left, resets on a date": async () => {
    quota(1200, 200_000, RESETS);
    await show(<QuotaBar />);
    await openTooltip();
  },
  "bar, none left": async () => {
    quota(1000, 1000);
    await show(<QuotaBar />);
  },
  "bar, no limit": async () => {
    quota(5000, 0);
    await show(<QuotaBar />);
    await openTooltip();
  },
  "bar, a run just spent some": async () => {
    quota(100, 1000);
    await show(<QuotaBar />);
    await act(async () => quota(150, 1000));
  },
  "improve form, its cost": async () => {
    quota(100, 1000);
    await show(<AiImproveForm onDone={() => undefined} />);
  },
  "improve form, no limit": async () => {
    quota(100, 0);
    await show(<AiImproveForm onDone={() => undefined} />);
  },
};

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  useLocaleStore.setState({ locale: "en" });
  useQuotaStore.setState({ quota: null, status: "idle" } as never);
});

const before = englishBefore as Record<string, string[]>;
const recorded: Record<string, string[]> = {};

describe("in English, every word as before", () => {
  for (const [state, reach] of Object.entries(states))
    it(state, async () => {
      await reach();
      if (RECORD) recorded[state] = seen();
      else expect(seen()).toEqual(before[state]);
    });

  if (RECORD)
    it("(recording)", () => {
      fs.writeFileSync(
        path.join(process.cwd(), "src/components/ui/quotaEnglish.fixture.json"),
        JSON.stringify(recorded, null, 1) + "\n",
      );
    });
});

describe("in Thai, every word in Thai, in the same places", () => {
  for (const [state, reach] of Object.entries(states))
    it(state, async () => {
      useLocaleStore.setState({ locale: "th" });
      await reach();
      expect(notThai(seen())).toEqual([]);
      expect(seen().length).toBe((before[state] ?? []).length);
      expect(seen().some((entry) => THAI.test(entry))).toBe(true);
    });
});

describe("the reset date", () => {
  for (const meter of ["pill", "bar"])
    it(`${meter}: in Thai the Thai way, Buddhist Era year`, async () => {
      useLocaleStore.setState({ locale: "th" });
      await states[`${meter}, plenty left, resets on a date`]();
      const shown = seen();
      expect(englishDates(shown)).toEqual([]);
      expect(gregorianYears(shown)).toEqual([]);
      expect(shown.some((entry) => entry.includes("1 เม.ย. 2569"))).toBe(true);
      expect(thaiDates(shown).length).toBeGreaterThan(0);
    });
});

describe("a change of language while it shows", () => {
  it("the pill and its tooltip follow it", async () => {
    await states["pill, plenty left, resets on a date"]();
    act(() => useLocaleStore.getState().setLocale("th"));
    expect(notThai(seen())).toEqual([]);
    expect(seen().some((entry) => entry.includes("1 เม.ย. 2569"))).toBe(true);
  });

  it("the bar follows it", async () => {
    await states["bar, no limit"]();
    act(() => useLocaleStore.getState().setLocale("th"));
    expect(notThai(seen())).toEqual([]);
  });
});

describe("a sentence still wholly in English keeps its English count", () => {
  // The regenerate-tasks dialog isn't localized yet (OUTSIDE): its token
  // line stays one language, "Unlimited left.", not half Thai.
  it("regenerating tasks, in Thai, no limit", async () => {
    useLocaleStore.setState({ locale: "th" });
    quota(100, 0);
    const plan = {
      dmp_id: "dmp-1",
      title: "Plan",
      status: "approved",
      active_version: 1,
      versions: [
        {
          number: 1,
          status: "approved",
          snapshot: { dataset: [{ dataset_id: "d1", title: "Survey" }] },
        },
      ],
    } as unknown as DmpRecord;
    await show(
      <RegenerateTasksDialog plan={plan} open onOpenChange={() => undefined} />,
    );
    const text = document.body.textContent?.replace(/\s+/g, " ") ?? "";
    expect(text).toContain("Unlimited left.");
    expect(text).not.toContain("ไม่จำกัด");
  });

  it("the assistant's token line, in Thai, no limit", async () => {
    useLocaleStore.setState({ locale: "th" });
    quota(100, 0);
    // jsdom draws no layout, so it has nothing to scroll.
    const proto = Element.prototype as { scrollIntoView?: () => void };
    const had = proto.scrollIntoView;
    proto.scrollIntoView = () => undefined;
    try {
      await show(<AiChatPanel open onClose={() => undefined} />);
    } finally {
      proto.scrollIntoView = had;
    }
    const text = document.body.textContent?.replace(/\s+/g, " ") ?? "";
    expect(text).toContain("Unlimited tokens left");
    expect(text).not.toContain("ไม่จำกัด");
  });
});
