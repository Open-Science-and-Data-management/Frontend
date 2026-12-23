import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { messages, translate, useLocaleStore, type MessageKey } from "@/i18n";
import * as readiness from "@/hooks/useDmpReadiness";
import { useAuthStore } from "@/store/authStore";
import {
  useDmpStore,
  type DmpRecord,
  type PlanVersion,
} from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useToastStore } from "@/store/toastStore";
import { ReviewDetail } from "@/pages/review/ReviewDetail";
import { ReviewQueue } from "@/pages/review/ReviewQueue";
import englishBefore from "./reviewEnglish.fixture.json";
import { englishDates, gregorianYears, thaiDates } from "@/test/dateWords";

/**
 * Review localization: the review queue and a plan's review page, with the
 * change list and version history they show. The English these showed
 * before was recorded from the code before this change
 * (reviewEnglish.fixture.json: every text, aria-label, title and
 * placeholder, in each state); in English it must stay word for word. In
 * Thai, every word of theirs is Thai: what stays is the person's own data,
 * numbers, dates (formatting them is a later step), acronyms, and the
 * product's name.
 *
 * The plan's content and its DCC summary are left out of the page here:
 * both are localized on their own and checked by their own tests.
 */
vi.mock("@/components/dmp/DmpReview", () => ({ DmpReview: () => null }));
vi.mock("@/components/dcc/DccSummary", () => ({ DccSummary: () => null }));
vi.mock("@/components/dmp/RdmSyncPanel", () => ({ RdmSyncPanel: () => null }));

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const RECORD = process.env.WRITE_REVIEW_FIXTURE === "1";
const THAI = /[\u0E00-\u0E7F]/;
const NOW = new Date("2026-03-10T12:00:00.000Z");
const at = (iso: string) => new Date(iso);

const chair = { name: "Dr. Somchai Dee", position: "Committee chair" };
const changes = [
  {
    path: "title",
    label: "Title",
    from: "Reef survey",
    to: "Coral reef survey",
    edit_type: "minor",
  },
  {
    path: "dataset[0].access",
    // Worded as diffPlans (and the server) store it.
    label: "Research output 1: Access",
    from: "closed",
    to: "open",
    edit_type: "major",
  },
] as PlanVersion["changes"];
const snapshot = { title: "Coral reef survey", dataset: [] };

const version = (over: Partial<PlanVersion>): PlanVersion =>
  ({
    number: 1,
    status: "pending",
    edit_type: "major",
    changes: [],
    snapshot,
    created_at: at("2026-03-01T09:00:00.000Z"),
    minor_edits: [],
    ...over,
  }) as unknown as PlanVersion;

const plan = (over: Partial<DmpRecord>): DmpRecord =>
  ({
    dmp_id: "dmp-1",
    project_id: "p1",
    title: "Coral reef survey",
    description: "",
    status: "pending",
    created_at: at("2026-01-01T00:00:00.000Z"),
    updated_at: at("2026-03-01T00:00:00.000Z"),
    tasks_generated: false,
    draft: { title: "Coral reef survey" },
    versions: [version({})],
    ...over,
  }) as DmpRecord;

/** Version 1 approved and in force, version 2 waiting with changes. */
const revision = () =>
  plan({
    active_version: 1,
    versions: [
      version({
        status: "approved",
        approver: chair,
        decided_at: at("2026-02-01T10:00:00.000Z"),
        note: "Looks complete.",
        minor_edits: [{ path: "title" }],
        changes: [changes[0]],
        edit_type: "minor",
      } as never),
      version({
        number: 2,
        changes,
        created_at: at("2026-03-05T09:00:00.000Z"),
      }),
    ],
  });

const queued: DmpRecord[] = [
  plan({}),
  {
    ...revision(),
    dmp_id: "dmp-2",
    title: "Village interviews",
    project_id: "p2",
  },
  plan({
    dmp_id: "dmp-3",
    title: "Soil cores",
    status: "approved",
    active_version: 1,
    versions: [
      version({
        status: "approved",
        decided_by: "committee",
        decided_at: at("2026-03-09T12:00:00.000Z"),
      } as never),
    ],
  }),
  plan({
    dmp_id: "dmp-4",
    title: "Old pilot",
    status: "draft",
    versions: [
      version({
        status: "rejected",
        approver: chair,
        decided_at: at("2026-02-20T12:00:00.000Z"),
        note: "Name the repository.",
      } as never),
    ],
  }),
];

/** The person's own data, dates, and the product's name: shown as they are in any language. */
const DATA = () => [
  "Coral reef survey",
  "Reef survey",
  "Village interviews",
  "Soil cores",
  "Old pilot",
  "Reef Project",
  "Village Project",
  "Somchai Dee",
  "Aran Chai",
  `${chair.name} (${chair.position})`,
  "Looks complete.",
  "Name the repository.",
  "closed",
  "open",
  "DMP-Researcher",
  ...[at("2026-03-01T09:00:00.000Z"), at("2026-03-05T09:00:00.000Z")].map((d) =>
    formatDistanceToNow(d),
  ),
  ...[
    at("2026-03-09T12:00:00.000Z"),
    at("2026-02-01T10:00:00.000Z"),
    at("2026-02-20T12:00:00.000Z"),
  ].map((d) => formatDistanceToNow(d, { addSuffix: true })),
];
const MONTHS = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g;
/**
 * Pieces drawn by parts outside this batch, named so they can't hide
 * anything else: none left (the confirm dialog's close button is localized).
 */
const OUTSIDE: [RegExp, string][] = [];
const englishIn = (entry: string) => {
  let rest = entry;
  for (const [pattern] of OUTSIDE) rest = rest.replace(pattern, "");
  rest = rest.slice(rest.indexOf(":") + 1);
  for (const d of [...DATA()]
    .filter(Boolean)
    .sort((x, y) => y.length - x.length))
    rest = rest.split(d).join(" ");
  rest = rest.replace(MONTHS, " ").replace(/\b[A-Z]{2,}\b/g, " ");
  return /[A-Za-z]{2,}/.test(rest);
};
const notThai = (entries: string[]) => entries.filter(englishIn);

let host: HTMLDivElement;
let root: Root;

/** Every text, aria-label, title and placeholder on the page; an element's text runs read as one piece. */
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

const render = (entry: string) =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path="/review" element={<ReviewQueue />} />
            <Route path="/review/:dmpId" element={<ReviewDetail />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>,
    ),
  );
const click = (el: Element | null | undefined) =>
  act(async () => {
    expect(el).toBeTruthy();
    (el as HTMLElement).click();
  });
const buttons = () => [...document.body.querySelectorAll("button")];
/** A key's words, once the key exists (before this change it doesn't). */
const say = (key: string, vars?: Record<string, number>) =>
  Object.prototype.hasOwnProperty.call(messages, key)
    ? translate(key as MessageKey, vars)
    : undefined;
/**
 * The button with exactly this text, in English or (version 1, then 2) its
 * Thai key: the last one, which is a dialog's when one is open.
 */
const button = (english: string, key?: string) =>
  buttons()
    .filter((b) => {
      const t = b.textContent?.trim();
      return (
        t === english ||
        (key !== undefined &&
          (t === say(key, { number: 1 }) || t === say(key, { number: 2 })))
      );
    })
    .at(-1);
const typeNote = (value: string) =>
  act(async () => {
    const box = document.querySelector("#review-note") as HTMLTextAreaElement;
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )!.set!.call(box, value);
    box.dispatchEvent(new Event("input", { bubbles: true }));
  });
const pending = <T,>() => new Promise<T>(() => undefined);

/** Shows plan `record` for review, its content arriving as `content` says. */
const review = async (
  record: DmpRecord | null,
  content: "ready" | "loading" | "error" = "ready",
) => {
  useDmpStore.setState({
    dmps: record ? [record] : [],
    refreshDmp: vi.fn(() =>
      content === "ready"
        ? Promise.resolve()
        : content === "loading"
          ? pending()
          : Promise.reject(new Error("offline")),
    ),
  } as never);
  await render("/review/dmp-1");
};

const states: Record<string, () => Promise<void>> = {
  "review, loading the plan": async () => {
    useDmpStore.setState({
      dmps: [],
      refreshDmp: vi.fn(() => pending()),
    } as never);
    await render("/review/dmp-1");
  },
  "review, plan not found": () => review(null),
  "review, first submission, incomplete": () => review(plan({})),
  "review, first submission, complete": async () => {
    vi.spyOn(readiness, "computeReadiness").mockReturnValue({
      canSubmit: true,
      unmetItems: [],
    } as never);
    await review(plan({}));
  },
  "review, revision": () => review(revision()),
  "review, a version sent back before": () =>
    review(
      plan({
        versions: [
          version({
            status: "rejected",
            decided_by: "committee",
            decided_at: at("2026-02-20T12:00:00.000Z"),
            note: "Name the repository.",
          } as never),
          version({ number: 2, created_at: at("2026-03-05T09:00:00.000Z") }),
        ],
      }),
    ),
  "review, content loading": () => review(plan({}), "loading"),
  "review, content failed": () => review(plan({}), "error"),
  "review, nothing pending, a version in force": () =>
    review(
      plan({
        status: "approved",
        active_version: 1,
        versions: [version({ status: "approved" })],
      }),
    ),
  "review, nothing pending, never submitted": () =>
    review(plan({ status: "draft", versions: [] })),
  "review, no reviewer signed in": async () => {
    useAuthStore.setState({ user: null } as never);
    await review(plan({}));
  },
  "review, confirming approval": async () => {
    await review(plan({}));
    await click(button("Approve version 1", "reviewPage.approveVersion"));
  },
  "review, confirming approval of a revision": async () => {
    await review(revision());
    await click(button("Approve version 2", "reviewPage.approveVersion"));
  },
  "review, confirming sending back": async () => {
    await review(plan({}));
    await typeNote("Name the repository.");
    await click(button("Send back", "reviewPage.sendBack"));
  },
  "review, confirming sending back a revision": async () => {
    await review(revision());
    await typeNote("Name the repository.");
    await click(button("Send back", "reviewPage.sendBack"));
  },
  "queue, empty": async () => {
    useDmpStore.setState({ dmps: [] } as never);
    await render("/review");
  },
  "queue, waiting and decided": () => render("/review"),
  "queue, one waiting": async () => {
    useDmpStore.setState({ dmps: [queued[0]] } as never);
    await render("/review");
  },
  "queue, a revision with only major changes": async () => {
    useDmpStore.setState({
      dmps: [
        {
          ...revision(),
          versions: [
            revision().versions[0],
            version({ number: 2, changes: [changes[1]] }),
          ],
        },
      ],
    } as never);
    await render("/review");
  },
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  useToastStore.setState({ toasts: [] });
  useAuthStore.setState({
    user: {
      user_id: "u1",
      name: "Aran",
      surname: "Chai",
      email: "aran@example.org",
      role: "committee",
    },
  } as never);
  useProjectStore.setState({
    projects: [
      { project_id: "p1", project_name: "Reef Project" },
      { project_id: "p2", project_name: "Village Project" },
    ],
    members: [
      { project_id: "p1", user_id: "u2", project_role: "researcher" },
      { project_id: "p2", user_id: "u2", project_role: "researcher" },
    ],
    users: [
      { user_id: "u2", name: "Somchai", surname: "Dee", role: "researcher" },
    ],
  } as never);
  useDmpStore.setState({
    dmps: queued,
    openDmpId: null,
    draft: {},
    status: "draft",
    approveDmp: vi.fn(async () => true),
    returnDmp: vi.fn(async () => true),
  } as never);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  useLocaleStore.setState({ locale: "en" });
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const before = englishBefore as Record<string, string[]>;

describe("in English, every word as before", () => {
  const recorded: Record<string, string[]> = {};
  for (const [state, reach] of Object.entries(states)) {
    it(state, async () => {
      await reach();
      const now = seen();
      if (RECORD) recorded[state] = now;
      else expect(now).toEqual(before[state]);
    });
  }
  if (RECORD)
    it("records the English", () => {
      expect(Object.keys(recorded)).toHaveLength(Object.keys(states).length);
      fs.writeFileSync(
        path.join(process.cwd(), "src/pages/review/reviewEnglish.fixture.json"),
        JSON.stringify(recorded, null, 1) + "\n",
      );
    });
});

describe("in Thai, every word of theirs in Thai", () => {
  for (const [state, reach] of Object.entries(states)) {
    it(state, async () => {
      useLocaleStore.setState({ locale: "th" });
      await reach();
      expect(notThai(seen())).toEqual([]);
      // The same places carry words: nothing went missing.
      expect(seen().length).toBe((before[state] ?? []).length);
    });
  }

  it("follows a change of language while it shows", async () => {
    await review(revision());
    act(() => useLocaleStore.getState().setLocale("th"));
    expect(notThai(seen())).toEqual([]);
    act(() => useLocaleStore.getState().setLocale("en"));
    expect(seen()).toEqual(before["review, revision"]);
  });

  for (const [entry, english] of [
    ["/review", "Review queue | DMP-Researcher"],
    ["/review/dmp-1", "Review: Coral reef survey | DMP-Researcher"],
  ] as const) {
    it(`the page title: ${english}`, async () => {
      useDmpStore.setState({
        refreshDmp: vi.fn(async () => undefined),
      } as never);
      await render(entry);
      await vi.waitFor(() => expect(document.title).toBe(english));
      act(() => useLocaleStore.getState().setLocale("th"));
      await vi.waitFor(() => expect(document.title).toMatch(THAI));
      expect(document.title.endsWith(" | DMP-Researcher")).toBe(true);
    });
  }
});

describe("the queue's version shorthand", () => {
  // "v1" has no run of two letters, so the general check can't see it.
  it("is said in the chosen language", async () => {
    useLocaleStore.setState({ locale: "th" });
    await render("/review");
    expect(seen()).toContain(
      `text:${translate("reviewQueue.versionShort" as MessageKey, { number: 1 })}`,
    );
    expect(seen()).not.toContain("text:· v1");
  });
});

describe("what's decided and sent doesn't change", () => {
  it("approving in Thai: the same approver, position and note go to the server", async () => {
    const approveDmp = vi.fn(async () => true);
    useDmpStore.setState({ approveDmp } as never);
    useLocaleStore.setState({ locale: "th" });
    await review(plan({}));
    await typeNote("Fine as it is.");
    await click(button("", "reviewPage.approveVersion"));
    await click(button("", "reviewPage.approve"));
    expect(approveDmp).toHaveBeenCalledWith(
      "dmp-1",
      {
        user_id: "u1",
        name: "Aran Chai",
        position: "Committee member",
        mbox: "aran@example.org",
      },
      "Fine as it is.",
    );
  });

  it("sending back in Thai: the same note, trimmed, goes to the server", async () => {
    const returnDmp = vi.fn(async () => true);
    useDmpStore.setState({ returnDmp } as never);
    useLocaleStore.setState({ locale: "th" });
    await review(plan({}));
    await typeNote("  Name the repository.  ");
    await click(button("", "reviewPage.sendBack"));
    await click(button("", "reviewPage.sendBack"));
    expect(returnDmp).toHaveBeenCalledWith(
      "dmp-1",
      expect.objectContaining({ position: "Committee member" }),
      "Name the repository.",
    );
  });

  it("the position box starts with the same value in Thai: it is what's saved", async () => {
    useLocaleStore.setState({ locale: "th" });
    await review(plan({}));
    expect(
      (document.querySelector("#review-position") as HTMLInputElement).value,
    ).toBe("Committee member");
  });
});

describe("notices are messages", () => {
  const toasts = () => useToastStore.getState().toasts;

  it("approved: in English as before; the researcher named; in Thai, Thai", async () => {
    await states["review, confirming approval"]();
    await click(button("Approve"));
    expect(toasts().map((t) => [t.title, t.description])).toEqual([
      ["Version 1 approved", "Somchai Dee has been notified."],
    ]);
    expect(toasts()[0].messages).toEqual({
      description: {
        key: "reviewPage.researcherNotified",
        vars: { name: "Somchai Dee" },
      },
    });

    act(() => root.unmount());
    root = createRoot(host);
    useToastStore.setState({ toasts: [] });
    useLocaleStore.setState({ locale: "th" });
    await review(plan({}));
    await click(button("", "reviewPage.approveVersion"));
    await click(button("", "reviewPage.approve"));
    expect(toasts()[0].title).toBe(
      translate("reviewPage.versionApproved" as MessageKey, { number: 1 }),
    );
    expect(toasts()[0].title).toMatch(THAI);
  });

  it("sent back: in English as before", async () => {
    await states["review, confirming sending back"]();
    await click(button("Send back"));
    expect(toasts().map((t) => [t.title, t.description])).toEqual([
      ["Version 1 sent back", "Your comments went to the researcher."],
    ]);
    expect(toasts()[0].messages).toEqual({
      description: { key: "reviewPage.commentsSent" },
    });
  });
});

describe("dates, in Thai the Thai way (E)", () => {
  // Where a date showed in English, a Thai one shows now: Buddhist Era
  // years, Thai months, times relative to now in Thai.
  for (const [state, reach] of Object.entries(states)) {
    const english = before[state] ?? [];
    if (englishDates(english).length === 0) continue;
    it(state, async () => {
      useLocaleStore.setState({ locale: "th" });
      await reach();
      const shown = seen();
      expect(englishDates(shown)).toEqual([]);
      expect(gregorianYears(shown)).toEqual([]);
      expect(thaiDates(shown).length).toBeGreaterThanOrEqual(
        englishDates(english).length,
      );
    });
  }
});
