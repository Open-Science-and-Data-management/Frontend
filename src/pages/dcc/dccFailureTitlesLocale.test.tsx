import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiError } from "@/api/aiContract";
import { dccApi } from "@/api/dccApi";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { Toaster } from "@/components/ui/toast";
import { DCC_CHECKLIST } from "@/config/dcc";
import { translate, useLocale, useLocaleStore, type MessageKey } from "@/i18n";
import { DccChecklist } from "@/pages/dcc/DccChecklist";
import { AnalyzeProposalError } from "@/store/aiFailures";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";

/**
 * The DCC page's two AI calls, failed: the whole notice (title, reason,
 * button) is in the chosen language, and English reads as it did.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let analyzeProposal: ReturnType<typeof vi.fn>;
let suggest: ReturnType<typeof vi.spyOn>;

const speak = (locale: "en" | "th") =>
  act(() => useLocaleStore.setState({ locale }));
const toast = () =>
  [
    ...host.querySelectorAll(
      '[data-test="toasts"] p, [data-test="toasts"] button',
    ),
  ]
    .map((e) => e.textContent)
    .filter(Boolean);
const press = async (key: MessageKey) => {
  const button = [...host.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(translate(key)),
  );
  expect(button?.disabled).toBe(false);
  await act(async () => button!.click());
};

/** Redrawn when the language changes, as App does it. */
const Page = () => {
  useLocale();
  return (
    <HelmetProvider>
      <ConfirmProvider>
        <MemoryRouter initialEntries={["/dmp/dmp-1/dcc"]}>
          <Routes>
            <Route path="/dmp/:dmpId/dcc" element={<DccChecklist />} />
          </Routes>
        </MemoryRouter>
        <div data-test="toasts">
          <Toaster />
        </div>
      </ConfirmProvider>
    </HelmetProvider>
  );
};

beforeEach(async () => {
  useLocaleStore.setState({ locale: "en" });
  useToastStore.setState({ toasts: [] });
  analyzeProposal = vi.fn();
  suggest = vi.spyOn(dccApi, "suggest") as never;
  useDmpStore.setState({
    status: "draft",
    coverage: "low",
    dmps: [{ dmp_id: "dmp-1", project_id: "p1" }],
    analyzeProposal,
  } as never);
  useProjectStore.setState({
    projects: [{ project_id: "p1", proposal_file_id: "f1" }],
  } as never);
  const item = DCC_CHECKLIST[0];
  useDccStore.setState({
    load: vi.fn(async () => undefined),
    dmpId: "dmp-1",
    status: "ready",
    mode: "server",
    suggestions: {},
    freshFromAnalysis: true,
    reapplyAll: vi.fn(async () => true),
    answers: {
      [item.id]: {
        item_id: item.id,
        status: "answered",
        option_ids: [],
        other_text: "Shared openly",
        answered_by: "u1",
        answered_at: "2025-01-01T00:00:00.000Z",
      },
    },
  } as never);
  useQuotaStore.setState({ hasTokensFor: () => true } as never);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(<Page />);
  });
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useLocaleStore.setState({ locale: "en" });
  vi.restoreAllMocks();
});

const calls = [
  {
    name: "redrafting the plan",
    button: "dcc.ai.redraft",
    fail: (err: unknown) => analyzeProposal.mockRejectedValue(err),
    times: () => analyzeProposal.mock.calls.length,
    en: "Couldn't redraft the plan",
    th: "ร่างแผนใหม่ไม่สำเร็จ",
  },
  {
    name: "asking for options",
    button: "dcc.ai.suggest",
    fail: (err: unknown) => suggest.mockRejectedValue(err as never),
    times: () => suggest.mock.calls.length,
    en: "Couldn't suggest options",
    th: "ขอตัวเลือกจาก AI ไม่สำเร็จ",
  },
] as const;

describe.each(calls)("$name, failed", ({ button, fail, times, en, th }) => {
  const unreachable = () =>
    new AiError({
      code: "network",
      retryable: true,
      userMessage: "Couldn't reach the AI service. Try again.",
    });
  const english = [
    en,
    "Couldn't reach the AI service. Try again.",
    "Try again",
  ];
  const thai = [th, "ติดต่อบริการ AI ไม่ได้ ลองอีกครั้ง", "ลองอีกครั้ง"];

  it("in English as before, and follows a change of language while it's up", async () => {
    fail(unreachable());
    await press(button);
    expect(toast()).toEqual(english);
    speak("th");
    expect(toast()).toEqual(thai);
    speak("en");
    expect(toast()).toEqual(english);
  });

  it("in Thai, and Try again still tries again", async () => {
    speak("th");
    fail(unreachable());
    await press(button);
    expect(toast()).toEqual(thai);
    expect(times()).toBe(1);
    const again = [
      ...host.querySelectorAll<HTMLButtonElement>(
        '[data-test="toasts"] button',
      ),
    ].find((b) => b.textContent === "ลองอีกครั้ง");
    await act(async () => again!.click());
    expect(times()).toBe(2);
  });

  it("a spent AI budget: title and reason in the same language", async () => {
    const spent = new AiError({
      code: "quota_exceeded",
      retryable: false,
      userMessage: "Budget used.",
      resets_at: null,
    });
    fail(spent);
    await press(button);
    expect(toast()).toEqual([
      en,
      "You've used your AI budget. You can keep editing by hand.",
    ]);
    act(() => useToastStore.setState({ toasts: [] }));
    speak("th");
    await press(button);
    expect(toast()).toEqual([th, "คุณใช้งบ AI หมดแล้ว คุณยังแก้ไขเองได้"]);
  });
});

describe("a redraft that stopped", () => {
  it.each([
    ["closed", "แผนถูกปิดไปแล้ว จึงไม่ได้ร่างใหม่"],
    ["no_plan", "การวิเคราะห์ไม่ได้สร้างแผนขึ้นมา"],
  ] as const)(
    "%s, in Thai: title and reason both in Thai",
    async (code, why) => {
      speak("th");
      analyzeProposal.mockRejectedValue(
        new AnalyzeProposalError(code, "English."),
      );
      await press("dcc.ai.redraft");
      expect(toast()).toEqual(["ร่างแผนใหม่ไม่สำเร็จ", why]);
    },
  );
});
