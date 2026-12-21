import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { Check, Eraser, RefreshCw, RotateCcw, Send } from "lucide-react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Provenance } from "@/api/aiContract";
import { aiThreadApi, type ServerThreadEntry } from "@/api/aiThreadApi";
import { AiChatPanel } from "@/components/dmp/AiChatPanel";
import { ChatProposalCard } from "@/components/dmp/ChatProposalCard";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { ConfidenceNote } from "@/components/ui/confidence-note";
import { RegeneratePopover } from "@/components/ui/regenerate-popover";
import { setAccessToken } from "@/api/http";
import { useLocale, useLocaleStore } from "@/i18n";
import { recordAiEvent, useAiThread, type ThreadTurn } from "@/store/aiThread";
import { useChatStore } from "@/store/chatStore";
import { notOpen, runToolCall, type ChatProposal } from "@/store/chatTools";
import { useDmpStore } from "@/store/dmpStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";
import { englishDates, gregorianYears } from "@/test/dateWords";
import type { DmpDraft } from "@/types/dmp";
import before_ from "./aiEditorEnglish.fixture.json";

/**
 * The AI in the plan editor: the assistant's panel, a suggested change, the
 * AI button on a field, and where a value came from.
 *
 * In English every word is as before (aiEditorEnglish.fixture.json, recorded
 * from the code before this change); in Thai every word of ours is Thai, in
 * the same places. What's sent to the server and written into the plan is the
 * same in both, but for one thing, agreed on: a suggested question is asked
 * in the words shown. How a real AI answers in Thai is not tested here.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const RECORD = process.env.WRITE_AI_EDITOR_FIXTURE === "1";
const before = before_ as Record<string, string[]>;
const LOCALES = ["en", "th"] as const;

let host: HTMLDivElement;
let root: Root;
let fetched: { url: string; method: string; body: Record<string, unknown> }[];

const dialog = () => document.body.querySelector('[role="dialog"]');
const seen = () => {
  const out: string[] = [];
  const walk = (el: Element) => {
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
  walk(dialog() ?? document.body);
  return out;
};
const page = () => seen().join("\n");

/** The person's own words, the AI's and the server's. Nothing of the app's. */
const DATA = [
  "Reef plan",
  "Better title",
  "Newer title",
  "Reef samples",
  "What about the reef?",
  "Counting coral.",
  "Say it plainly",
  "The model is overloaded.",
  "Data will be shared openly",
  "Section 2",
  "coral",
  "reef",
  "Protected A",
  "Protected B",
  "10 years",
  "5 years",
  "NetCDF",
  "future_section",
  // A path in the plan that names no field.
  "nonsense",
];
/** English left once the person's words and acronyms (AI, DOI) are out. */
const englishIn = (entry: string) => {
  let rest = entry.slice(entry.indexOf(":") + 1);
  for (const d of DATA) rest = rest.split(d).join(" ");
  return /[A-Za-z]{2,}/.test(rest.replace(/\b[A-Z]{2,}\b/g, " "));
};
const notThai = (entries: string[]) => entries.filter(englishIn);

const speak = (locale: "en" | "th") =>
  act(() => useLocaleStore.getState().setLocale(locale));

/** As App does: the whole tree is drawn again when the language changes. */
const Shell = ({ make }: { make: () => React.ReactElement }) => {
  useLocale();
  return (
    <Routes>
      <Route path="/dmp/:dmpId/edit" element={make()} />
      <Route path="/dmp/:dmpId/review" element={make()} />
    </Routes>
  );
};
const show = (make: () => React.ReactElement, at = "/dmp/dmp-1/edit") =>
  act(async () =>
    root.render(
      <ConfirmProvider>
        <MemoryRouter initialEntries={[at]}>
          <Shell make={make} />
        </MemoryRouter>
      </ConfirmProvider>,
    ),
  );
const showPanel = (at?: string) =>
  show(() => <AiChatPanel open onClose={() => undefined} />, at);
const click = (el: Element | null | undefined) =>
  act(async () => {
    (el as HTMLElement).click();
  });
const buttons = (within: ParentNode = document.body) => [
  ...within.querySelectorAll("button"),
];
/** A button by the drawing on it: it's called differently per language. */
const byIcon = (Icon: typeof Check) => {
  const drawing = (svg: string) => svg.replace(/^<svg[^>]*>/, "");
  const wanted = drawing(renderToStaticMarkup(<Icon />));
  return [...document.body.querySelectorAll("button svg")]
    .find((svg) => drawing(svg.outerHTML) === wanted)
    ?.closest("button");
};
const type = (input: Element | null, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(input, value);
    input!.dispatchEvent(new Event("input", { bubbles: true }));
  });

const draft = (over: object = {}) =>
  ({
    title: "Reef plan",
    dataset: [
      {
        dataset_id: "d1",
        title: "Reef samples",
        access: "shared",
        personal_data: "no",
        sensitive_data: "yes",
        protection_level: "Protected A",
        status: "planned",
        keyword: ["coral"],
        preservation: { duration: "5 years", doi_requested: false },
      },
      { dataset_id: "d2", title: "", access: "closed" },
    ],
    ...over,
  }) as unknown as DmpDraft;
const open = (plan: DmpDraft, over: object = {}) =>
  useDmpStore.setState({
    openDmpId: "dmp-1",
    status: "draft",
    draft: plan,
    ...over,
  } as never);

let nextId = 0;
const entry = (
  kind: ServerThreadEntry["kind"],
  content: Record<string, unknown>,
  over: Partial<ServerThreadEntry> = {},
): ServerThreadEntry => ({
  object: "ai_thread_entry",
  entry_id: `e${++nextId}`,
  dmp_id: "dmp-1",
  kind,
  content,
  token_count: 0,
  decision: null,
  hidden: false,
  created_at: "2026-03-02T09:00:00Z",
  ...over,
});
const suggest = (...changes: [string, unknown][]) =>
  entry("assistant", {
    text: "Counting coral.",
    proposal: {
      changes: changes.map(([path_, value]) => ({ path: path_, value })),
    },
  });
const thread = (entries: ServerThreadEntry[], hasMore = false) =>
  vi.spyOn(aiThreadApi, "list").mockResolvedValue({ entries, hasMore });

const quota = (limit: number, used = 0) =>
  useQuotaStore.setState({ quota: { limit, used } } as never);

const RESETS = new Date(2027, 0, 5);
/** The AI's reply to a question: it fails, as the server says it. */
const stream = (event: Record<string, unknown>) =>
  new Response(`data: ${JSON.stringify(event)}\n\n`, {
    headers: { "Content-Type": "text/event-stream" },
  });
const FAILURES: Record<string, () => Response | Promise<Response>> = {
  "budget spent, with a date": () =>
    stream({
      event: "error",
      code: "quota_exceeded",
      message: "x",
      retryable: false,
      resets_at: RESETS.toISOString(),
    }),
  "budget spent, no date": () =>
    stream({
      event: "error",
      code: "quota_exceeded",
      message: "x",
      retryable: false,
    }),
  "out of reach": () => Promise.reject(new TypeError("Failed to fetch")),
  "cut off": () => stream({ event: "delta", text: "Cou" }),
  "stopped by the person": () =>
    Promise.reject(new DOMException("Aborted", "AbortError")),
  "refused before it started": () =>
    new Response(JSON.stringify({ error: { code: "x", message: "x" } }), {
      status: 500,
    }),
  "the service's own reason": () =>
    stream({
      event: "error",
      code: "ai_provider_error",
      message: "The model is overloaded.",
    }),
};
let reply: () => Response | Promise<Response>;

/** Everything a suggestion can be refused for on accepting, and its setup. */
const change = (over: Partial<ChatProposal> = {}): ChatProposal => ({
  id: "p1",
  kind: "field",
  label: "Title",
  section: "general",
  path: "title",
  before: "Reef plan",
  beforeValue: "Reef plan",
  after: "Better title",
  value: "Better title",
  needsHumanConfirm: false,
  status: "pending",
  ...over,
});
const onAccess: Partial<ChatProposal> = {
  label: "Reef samples: Access",
  section: "dataset",
  path: "dataset[0].access",
  datasetId: "d1",
  datasetField: "access",
  output: { title: "Reef samples", number: 1 },
  before: "open",
  beforeValue: "open",
  after: "closed",
  value: "closed",
};
const ASK_AGAIN = "Ask again if you still want the change.";
const REFUSALS: Record<string, { p: ChatProposal; reason: string }> = {
  "the field changed": {
    p: change({ beforeValue: "Older" }),
    reason: `This changed after I suggested it and now reads "Reef plan". ${ASK_AGAIN}`,
  },
  "a choice changed": {
    p: change(onAccess),
    reason: `This changed after I suggested it and now reads "shared". ${ASK_AGAIN}`,
  },
  "the field was emptied": {
    p: change({
      label: "Description",
      path: "description",
      beforeValue: "Older",
    }),
    reason: `This changed after I suggested it and now reads "Not set". ${ASK_AGAIN}`,
  },
  "the output is gone": {
    p: change({ ...onAccess, datasetId: "gone" }),
    reason: "That research output is no longer in the plan.",
  },
  "the field is locked": {
    p: change({ label: "Begin date", path: "begin_date" }),
    reason: "This field is locked now, so I can't apply it.",
  },
  "the value no longer fits": {
    p: change({ value: "" }),
    reason: "That value no longer fits this field.",
  },
  "nothing to apply": {
    p: change({ label: "nonsense", path: undefined }),
    reason: "Nothing to apply.",
  },
  "not a field of the plan": {
    p: change({ label: "nonsense", path: "nonsense" }),
    reason: '"nonsense" is not a field of the plan.',
  },
  "not a field of an output": {
    p: change({
      ...onAccess,
      label: "Reef samples: nonsense",
      datasetField: "nonsense",
      before: "coral",
      after: "reef",
    }),
    reason: '"nonsense" is not a field of a research output.',
  },
  "a task, plan not approved": {
    p: change({
      kind: "task",
      label: "New task",
      before: "None",
      beforeValue: undefined,
      path: undefined,
      task: {
        title: "Better title",
        lifecycle_stage: "collect",
        priority: "medium",
      } as never,
    }),
    reason:
      "The plan is no longer approved, so a task can't be added from here.",
  },
};
const holds = (proposals: ChatProposal[]) =>
  act(() =>
    useAiThread.setState({
      decided: {},
      paging: { "dmp-1": { loaded: true, loading: false, hasMore: false } },
      threads: {
        "dmp-1": [
          {
            id: "m1",
            kind: "assistant",
            text: "Counting coral.",
            at: new Date(),
            proposals,
          },
        ],
      },
    }),
  );
const refuse = async (name: string) => {
  open(draft());
  holds([REFUSALS[name].p]);
  await showPanel();
  await click(byIcon(Check));
};

const ask = async (text = "What about the reef?") => {
  await type(document.body.querySelector("form input"), text);
  await click(byIcon(Send));
};

const aiButton = (mode: "rewrite" | "polish", onRegenerate = vi.fn()) =>
  show(() => (
    <RegeneratePopover
      fieldLabel="Reef plan"
      mode={mode}
      onRegenerate={onRegenerate}
    />
  ));
const popover = async (mode: "rewrite" | "polish", onRegenerate = vi.fn()) => {
  await aiButton(mode, onRegenerate);
  await click(byIcon(RefreshCw));
  return onRegenerate;
};
const PROVENANCE: Record<string, Provenance> = {
  "nothing in the proposal": { source: "none" } as Provenance,
  "the proposal": { source: "proposal" } as Provenance,
  "a section of it": { source: "proposal", section: "Section 2" } as Provenance,
  "a quote from it": {
    source: "proposal",
    section: "Section 2",
    quote: "Data will be shared openly",
  } as Provenance,
};

const states: Record<string, () => Promise<unknown>> = {
  "panel, a blank plan": async () => {
    open({} as DmpDraft);
    await showPanel();
  },
  "panel, a plan, no limit": async () => {
    quota(0);
    await showPanel("/dmp/dmp-1/edit?section=dataset");
  },
  "panel, tokens left": async () => {
    quota(5000, 1200);
    await showPanel("/dmp/dmp-1/edit?section=people");
  },
  "panel, tokens not known, a section the app doesn't know": () =>
    showPanel("/dmp/dmp-1/edit?section=future_section"),
  "panel, off the editor": () => showPanel("/dmp/dmp-1/review"),
  "panel, a question typed": async () => {
    quota(5000, 1200);
    await showPanel();
    await type(
      document.body.querySelector("form input"),
      "What about the reef?",
    );
  },
  "panel, older entries to show": async () => {
    thread([entry("user", { text: "What about the reef?" })], true);
    await showPanel();
  },
  "panel, what the AI did": async () => {
    thread([
      ...[
        "analyze-proposal",
        "regenerate-field",
        "suggest",
        "generate-tasks",
        "checklist",
        "chat",
      ].map((action) =>
        entry("event", {
          action,
          usage: { input_tokens: 1000, output_tokens: 200 },
        }),
      ),
    ]);
    await showPanel();
  },
  "panel, what was asked for": async () => {
    thread([
      entry("user", { action: "suggest", direction: "Say it plainly" }),
      entry("user", { action: "analyze_proposal" }),
      ...[
        "shorter",
        "formal",
        "custom: Say it plainly",
        "emphasize: Say it plainly",
      ].map((direction) =>
        entry("user", { action: "regenerate-field", direction }),
      ),
    ]);
    await showPanel();
  },
  "panel, suggestions waiting": async () => {
    thread([
      suggest(
        ["title", "Better title"],
        ["dataset[0].access", "open"],
        ["dataset[1].personal_data", "unknown"],
        ["ethical_issues_exist", true],
      ),
      entry("event", {
        action: "suggest",
        usage: { input_tokens: 1000, output_tokens: 200 },
      }),
    ]);
    await showPanel();
  },
  "panel, suggestions decided": async () => {
    holds([
      change({ status: "accepted" }),
      change({ id: "p2", status: "rejected" }),
      change({ id: "p3", status: "rejected" }),
      change({ id: "p4", status: "stale" }),
    ]);
    await showPanel();
  },
  "panel, a reply on its way": async () => {
    await showPanel();
    act(() =>
      useChatStore.setState({
        isThinking: true,
        pendingTicket: useAiThread.getState().ticket("dmp-1"),
      }),
    );
  },
  "panel, a reply on its way for another plan": async () => {
    await showPanel();
    act(() =>
      useChatStore.setState({
        isThinking: true,
        pendingTicket: useAiThread.getState().ticket("dmp-2"),
      }),
    );
  },
  ...Object.fromEntries(
    [0, 1, 2].map((waiting) => [
      `clearing, ${waiting} waiting`,
      async () => {
        holds([
          change({ id: "p0", status: "rejected" }),
          ...Array.from({ length: waiting }, (_, i) => change({ id: `w${i}` })),
        ]);
        await showPanel();
        await click(byIcon(Eraser));
      },
    ]),
  ),
  ...Object.fromEntries(
    Object.keys(FAILURES).map((name) => [
      `a question failed: ${name}`,
      async () => {
        reply = FAILURES[name];
        await showPanel();
        await ask();
      },
    ]),
  ),
  ...Object.fromEntries(
    Object.keys(REFUSALS).map((name) => [
      `refused: ${name}`,
      () => refuse(name),
    ]),
  ),
  "a new task suggested": () =>
    show(() => (
      <ChatProposalCard
        proposal={REFUSALS["a task, plan not approved"].p}
        onAccept={() => undefined}
        onReject={() => undefined}
      />
    )),
  "the AI button closed, its own text": () => aiButton("rewrite"),
  "the AI button closed, the person's text": () => aiButton("polish"),
  "the AI button, its own text": () => popover("rewrite"),
  "the AI button, the person's text": () => popover("polish"),
  ...Object.fromEntries(
    Object.entries(PROVENANCE).map(([name, provenance]) => [
      `where a value came from: ${name}`,
      () => show(() => <ConfidenceNote provenance={provenance} />),
    ]),
  ),
};

const proto = Element.prototype as { scrollIntoView?: () => void };
const hadScroll = proto.scrollIntoView;

beforeEach(() => {
  // jsdom draws no layout, so it has nothing to scroll.
  proto.scrollIntoView = () => undefined;
  nextId = 0;
  fetched = [];
  reply = FAILURES["out of reach"];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      if (/\/ai\//.test(String(url))) {
        fetched.push({
          url: String(url),
          method: init.method ?? "GET",
          body: JSON.parse(String(init.body)),
        });
        return reply();
      }
      return new Response("{}", { status: 404 });
    }),
  );
  useAiThread.setState({ threads: {}, raw: {}, paging: {}, decided: {} });
  useChatStore.setState({ isThinking: false, pendingTicket: null });
  useQuotaStore.setState({ quota: null, refresh: async () => undefined });
  useToastStore.setState({ toasts: [] });
  open(draft());
  thread([]);
  vi.spyOn(aiThreadApi, "decide").mockResolvedValue({
    entry_id: "none",
  } as never);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useDmpStore.getState().abandonUnsaved();
  useDmpStore.setState({ openDmpId: null, draft: {} } as never);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  proto.scrollIntoView = hadScroll;
});

describe("in English: word for word as before", () => {
  const recorded: Record<string, string[]> = {};
  for (const state of Object.keys(states))
    it(state, async () => {
      await states[state]();
      if (RECORD) recorded[state] = seen();
      else expect(seen()).toEqual(before[state]);
    });
  it.runIf(RECORD)("recorded", () => {
    fs.writeFileSync(
      path.join(__dirname, "aiEditorEnglish.fixture.json"),
      `${JSON.stringify(recorded, null, 2)}\n`,
    );
  });
});

describe.skipIf(RECORD)(
  "in Thai: every word of ours, in the same places",
  () => {
    for (const state of Object.keys(states))
      it(state, async () => {
        speak("th");
        await states[state]();
        expect(notThai(seen())).toEqual([]);
        expect(seen().length).toBe(before[state].length);
        expect(englishDates(seen())).toEqual([]);
        expect(gregorianYears(seen())).toEqual([]);
      });
  },
);

describe.skipIf(RECORD)("the language changed while it shows", () => {
  // A dialog already open keeps its words (an accepted limitation).
  for (const state of Object.keys(states).filter(
    (s) => !s.startsWith("clearing"),
  ))
    it(`${state}: to Thai and back`, async () => {
      await states[state]();
      speak("th");
      expect(notThai(seen())).toEqual([]);
      speak("en");
      expect(seen()).toEqual(before[state]);
    });
});

describe("what's sent when a suggestion can't be applied", () => {
  for (const locale of LOCALES)
    for (const name of Object.keys(REFUSALS)) {
      it(`${name}, in ${locale}: the English reason, as before`, async () => {
        speak(locale);
        await refuse(name);
        expect(vi.mocked(aiThreadApi.decide).mock.calls).toEqual([
          ["dmp-1", "m1", "stale", REFUSALS[name].reason],
        ]);
        expect(useDmpStore.getState().draft).toEqual(draft());
      });

      it(`${name}, all accepted at once, in ${locale}: the same`, async () => {
        speak(locale);
        holds([REFUSALS[name].p]);
        act(() => useChatStore.getState().acceptAll("dmp-1", "m1"));
        expect(useDmpStore.getState().draft).toEqual(draft());
        expect(vi.mocked(aiThreadApi.decide).mock.calls).toEqual([
          ["dmp-1", "m1", "stale", REFUSALS[name].reason],
        ]);
        await showPanel();
        if (locale === "th") expect(notThai(seen())).toEqual([]);
        else expect(page()).toContain(REFUSALS[name].reason);
      });
    }

  it("the PUT itself holds the status and the English reason, nothing else", async () => {
    vi.mocked(aiThreadApi.decide).mockRestore();
    const puts: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit = {}) => {
        if (init.method === "PUT") puts.push(JSON.parse(String(init.body)));
        return new Response("{}", { status: 200 });
      }),
    );
    speak("th");
    setAccessToken("signed-in");
    try {
      await refuse("a choice changed");
      await act(async () => undefined);
    } finally {
      setAccessToken(null);
    }
    expect(puts).toEqual([
      { status: "stale", stale_reason: REFUSALS["a choice changed"].reason },
    ]);
  });

  it("the stored words don't change with the language, only those shown", async () => {
    await refuse("a choice changed");
    const stored = () =>
      (useAiThread.getState().threads["dmp-1"][0] as ThreadTurn).proposals![0]
        .staleReason;
    const said = stored();
    speak("th");
    expect(stored()).toBe(said);
    expect(page()).not.toContain(said);
    expect(page()).toContain("แบ่งปันแบบมีเงื่อนไข");
  });
});

describe("a failed question", () => {
  it.each(LOCALES)(
    "in %s: kept in the thread in the same English words",
    async (locale) => {
      speak(locale);
      reply = FAILURES["budget spent, with a date"];
      await showPanel();
      await ask();
      const turn = useAiThread.getState().threads["dmp-1"].at(-1) as ThreadTurn;
      expect(turn.text).toBe(
        `You've used your AI budget. It resets on ${RESETS.toLocaleDateString()}. You can keep editing by hand meanwhile.`,
      );
      expect(turn.failed).toEqual({
        retryable: false,
        request: "What about the reef?",
      });
    },
  );

  it("in Thai: the reset date the Thai way", async () => {
    speak("th");
    await states["a question failed: budget spent, with a date"]();
    expect(page()).toContain("5 ม.ค. 2570");
  });

  it("a reset date that can't be read is still told", async () => {
    speak("th");
    reply = () =>
      stream({
        event: "error",
        code: "quota_exceeded",
        message: "x",
        retryable: false,
        resets_at: "nonsense",
      });
    await showPanel();
    await ask();
    expect(page()).toContain("งบ AI หมดแล้ว");
  });

  it("the service's own reason is left as it came", async () => {
    speak("th");
    await states["a question failed: the service's own reason"]();
    expect(page()).toContain("text:The model is overloaded.");
  });

  it.each(LOCALES)("in %s: trying again asks the same", async (locale) => {
    speak(locale);
    reply = FAILURES["cut off"];
    await showPanel("/dmp/dmp-1/edit?section=people");
    await ask();
    await click(byIcon(RotateCcw));
    const body = { message: "What about the reef?", section: "people" };
    expect(fetched.map((f) => f.body as unknown)).toEqual([body, body]);
  });
});

describe("the suggested questions", () => {
  const QUESTIONS = {
    en: [
      "Summarise this plan",
      "What's still needed before I submit?",
      "Explain protection level",
      "Change retention to 15 years for every output",
    ],
    th: [
      "สรุปแผนนี้",
      "ก่อนส่งแผน ยังต้องทำอะไรอีก",
      "อธิบายระดับการคุ้มครอง",
      "เปลี่ยนระยะเวลาเก็บรักษาเป็น 15 ปีสำหรับผลผลิตงานวิจัยทุกชิ้น",
    ],
  };
  for (const locale of LOCALES)
    QUESTIONS[locale].forEach((question, i) =>
      it(`${locale}, number ${i + 1}: asked in the words shown, at once`, async () => {
        speak(locale);
        await showPanel();
        const shown = buttons().filter((b) =>
          QUESTIONS[locale].includes(b.textContent ?? ""),
        );
        expect(shown.map((b) => b.textContent)).toEqual(QUESTIONS[locale]);
        await click(shown[i]);
        expect(fetched).toEqual([
          {
            url: expect.stringMatching(/\/dmps\/dmp-1\/ai\/chat$/),
            method: "POST",
            body: { message: question, section: "general" },
          },
        ]);
        expect(page()).toContain(`text:${question}`);
      }),
    );
});

describe("the AI button on a field", () => {
  it.each(LOCALES)(
    "in %s: Shorter and More formal ask for the same as before",
    async (locale) => {
      speak(locale);
      for (const mode of ["rewrite", "polish"] as const)
        for (const [i, kind] of (["shorter", "formal"] as const).entries()) {
          const asked = await popover(mode);
          const options = buttons(
            document.body.querySelector("[data-radix-popper-content-wrapper]")!,
          );
          await click(options[i]);
          expect(asked.mock.calls).toEqual([[{ kind }]]);
        }
    },
  );

  it.each(LOCALES)("in %s: the person's own words as typed", async (locale) => {
    speak(locale);
    const asked = await popover("rewrite");
    await type(document.body.querySelector("form input"), " Say it plainly ");
    await click(document.body.querySelector('form [type="submit"]'));
    expect(asked.mock.calls).toEqual([
      [{ kind: "custom", detail: "Say it plainly" }],
    ]);
  });
});

describe("a suggested change: its field and values", () => {
  const card = (proposal: ChatProposal) =>
    show(() => (
      <ChatProposalCard
        proposal={proposal}
        onAccept={() => undefined}
        onReject={() => undefined}
      />
    ));
  const suggested = (path_: string, value: unknown, plan = draft()) => {
    const [p] = runToolCall(
      { tool: "proposeFieldChange", path: path_, value },
      { draft: plan, planActive: false, unmet: [] },
    ).proposals;
    return p;
  };
  /** Name, before and after, as the card shows them. */
  const words = () => [
    host.querySelector("p")?.textContent,
    ...[...host.querySelectorAll("span.truncate")].map((s) => s.textContent),
  ];

  const CASES: [string, unknown, string[], string[]][] = [
    [
      "title",
      "Better title",
      ["Title", "Reef plan", "Better title"],
      ["ชื่อเรื่อง", "Reef plan", "Better title"],
    ],
    [
      "ethical_issues_exist",
      true,
      ["Ethical issues exist", "Not set", "Yes"],
      ["ประเด็นจริยธรรม", "ไม่ได้ระบุ", "มี"],
    ],
    [
      "ethical_issues_exist",
      false,
      ["Ethical issues exist", "Not set", "No"],
      ["ประเด็นจริยธรรม", "ไม่ได้ระบุ", "ไม่มี"],
    ],
    [
      "dataset[0].access",
      "open",
      ["Reef samples: Access", "shared", "open"],
      ["Reef samples: การเข้าถึง", "แบ่งปันแบบมีเงื่อนไข", "เปิด"],
    ],
    [
      "dataset[1].access",
      "open",
      ["Output 2: Access", "closed", "open"],
      ["ผลผลิตงานวิจัยที่ 2: การเข้าถึง", "ปิด", "เปิด"],
    ],
    [
      "dataset[0].status",
      "shared",
      ["Reef samples: Status", "planned", "shared"],
      ["Reef samples: สถานะ", "วางแผนไว้", "เผยแพร่แล้ว"],
    ],
    [
      "dataset[0].personal_data",
      "unknown",
      ["Reef samples: Personal data", "no", "unknown"],
      ["Reef samples: ข้อมูลส่วนบุคคล", "ไม่มี", "ไม่ทราบ"],
    ],
    [
      "dataset[0].sensitive_data",
      "no",
      ["Reef samples: Sensitive data", "yes", "no"],
      ["Reef samples: ข้อมูลอ่อนไหว", "มี", "ไม่มี"],
    ],
    // No Thai for these: as they are, as in the form.
    [
      "dataset[0].protection_level",
      "Protected B",
      ["Reef samples: Protection level", "Protected A", "Protected B"],
      ["Reef samples: ระดับการคุ้มครอง", "Protected A", "Protected B"],
    ],
    [
      "dataset[0].keyword",
      ["coral", "reef"],
      ["Reef samples: Keyword", "coral", "coral, reef"],
      ["Reef samples: คำสำคัญ", "coral", "coral, reef"],
    ],
    [
      "dataset[0].preservation.duration",
      "10 years",
      ["Reef samples: Duration", "5 years", "10 years"],
      ["Reef samples: ระยะเวลาเก็บรักษา", "5 years", "10 years"],
    ],
    [
      "dataset[0].preservation.format",
      "NetCDF",
      ["Reef samples: Format", "Not set", "NetCDF"],
      ["Reef samples: รูปแบบไฟล์", "ไม่ได้ระบุ", "NetCDF"],
    ],
    [
      "dataset[0].preservation.doi_requested",
      true,
      ["Reef samples: Doi requested", "No", "Yes"],
      ["Reef samples: ขอ DOI", "ไม่ใช่", "ใช่"],
    ],
  ];
  for (const [path_, value, english, thai] of CASES)
    it(`${path_} to ${JSON.stringify(value)}`, async () => {
      const proposal = suggested(path_, value);
      const kept = structuredClone(proposal);
      await card(proposal);
      expect(words()).toEqual(english);
      speak("th");
      expect(words()).toEqual(thai);
      // What's applied is never what's shown.
      expect(proposal).toEqual(kept);
      expect(proposal.value).toEqual(value);
    });

  it("words the person wrote are never taken for the app's", async () => {
    speak("th");
    const plan = draft({ title: "open", description: "Not set" });
    await card(suggested("title", "shared", plan));
    expect(words()).toEqual(["ชื่อเรื่อง", "open", "shared"]);
    await card(suggested("description", "None", plan));
    expect(words()).toEqual(["คำอธิบาย", "Not set", "None"]);
  });

  it("an output the person named Output 1 keeps its name", async () => {
    speak("th");
    const plan = draft();
    plan.dataset![0].title = "Output 1";
    await card(suggested("dataset[0].access", "open", plan));
    expect(words()[0]).toBe("Output 1: การเข้าถึง");
  });

  it("lists of people, costs and outputs have a Thai name too", async () => {
    speak("th");
    for (const [key, label, name] of [
      ["contributor", "Contributor", "ผู้ร่วมโครงการ"],
      ["cost", "Cost", "รายการค่าใช้จ่าย"],
      ["dataset", "Dataset", "ผลผลิตงานวิจัย"],
    ]) {
      await card(change({ path: key, label }));
      expect(words()[0]).toBe(name);
    }
  });

  it("a field the app has no Thai for keeps its stored name", async () => {
    speak("th");
    await card(change({ path: "some_new_field", label: "Some new field" }));
    expect(words()[0]).toBe("Some new field");
  });

  it("an output's field, its output not known: the stored name", async () => {
    speak("th");
    await card(change({ ...onAccess, output: undefined }));
    expect(words()[0]).toBe("Reef samples: Access");
  });

  it("a value changed since, not of a known choice: as it is", async () => {
    speak("th");
    open(draft({ title: "Newer title" }));
    holds([change()]);
    await showPanel();
    await click(byIcon(Check));
    expect(page()).toContain("Newer title");
    expect(notThai(seen())).toEqual([]);
  });

  it.each(LOCALES)(
    "in %s: accepting writes the value itself into the plan",
    async (locale) => {
      speak(locale);
      thread([
        suggest(["dataset[0].access", "open"], ["ethical_issues_exist", true]),
      ]);
      await showPanel();
      act(() => useChatStore.getState().acceptAll("dmp-1", "e1"));
      const plan = useDmpStore.getState().draft;
      expect(plan.dataset?.[0].access).toBe("open");
      expect(plan.ethical_issues_exist).toBe(true);
      expect(vi.mocked(aiThreadApi.decide).mock.calls).toEqual([
        ["dmp-1", "e1", "accepted", undefined],
      ]);
      if (locale === "th") expect(notThai(seen())).toEqual([]);
    },
  );
});

describe("clearing the conversation", () => {
  for (const locale of LOCALES)
    it(`in ${locale}: Keep leaves it, Clear clears it`, async () => {
      speak(locale);
      const clear = vi
        .spyOn(aiThreadApi, "clear")
        .mockResolvedValue(undefined as never);
      const press = (icon: "keep" | "clear") => {
        const words =
          locale === "en"
            ? { keep: "Keep", clear: "Clear" }
            : { keep: "เก็บไว้", clear: "ล้าง" };
        return click(
          buttons(dialog()!).find((b) => b.textContent === words[icon]),
        );
      };
      await states["clearing, 1 waiting"]();
      await press("keep");
      expect(clear).not.toHaveBeenCalled();
      await click(byIcon(Eraser));
      await press("clear");
      expect(clear.mock.calls).toEqual([["dmp-1"]]);
    });
});

describe("words with nothing to translate them from", () => {
  it("an AI run noted in words of its own is shown in those", async () => {
    speak("th");
    await showPanel();
    act(() =>
      recordAiEvent("dmp-1", {
        action: "chat",
        summary: "Counting coral.",
        token_count: 5,
      }),
    );
    expect(page()).toContain("text:Counting coral.");
  });

  it.each(LOCALES)(
    "in %s: a plan no longer open is refused in the same English",
    (locale) => {
      speak(locale);
      expect(notOpen()).toMatchObject({
        ok: false,
        reason: "The plan isn't open in the editor.",
      });
    },
  );
});
