import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { format, formatDistanceToNow } from "date-fns";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { messages, translate, useLocaleStore, type MessageKey } from "@/i18n";
import { useAuthStore } from "@/store/authStore";
import { useDmpStore } from "@/store/dmpStore";
import { useQuotaStore } from "@/store/quotaStore";
import { Home } from "@/pages/home/Home";
import { Landing } from "@/pages/landing/Landing";
import { CommitteeHome } from "@/pages/review/CommitteeHome";
import { ProjectProgressList } from "@/components/dashboard/ProjectProgressList";
import { AwaitingReviewList } from "@/components/dashboard/AwaitingReviewList";
import englishBefore from "./dashboardEnglish.fixture.json";
import { englishDates, gregorianYears, thaiDates } from "@/test/dateWords";

/**
 * Dashboard and landing localization: the researcher's dashboard (and its
 * first-visit welcome), the committee's dashboard, the public landing page,
 * and the panels and how-it-works pieces they're built from. The English
 * these showed before was recorded from the code before this change
 * (dashboardEnglish.fixture.json); in English it must stay word for word.
 * In Thai, every word of theirs is Thai: what stays is the person's own
 * data, numbers, dates (formatting them is a later step), acronyms, and
 * the product's name.
 *
 * What the dashboards count comes from two hooks; here they hand over fixed
 * numbers, so each wording can be reached. The quota meter is drawn by a
 * part outside this batch.
 */
const researcher = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
const committee = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));
const library = vi.hoisted(() => ({ plans: [] as unknown[] }));
vi.mock("@/hooks/useResearcherDashboard", () => ({
  useResearcherDashboard: () => researcher.data,
}));
vi.mock("@/hooks/useCommitteeDashboard", () => ({
  useCommitteeDashboard: () => committee.data,
}));
vi.mock("@/hooks/useDmpLibrary", () => ({
  useDmpLibrary: () => library.plans,
}));
vi.mock("@/components/ui/quota-indicator", () => ({
  QuotaIndicator: () => null,
}));

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const RECORD = process.env.WRITE_DASHBOARD_FIXTURE === "1";
const THAI = /[\u0E00-\u0E7F]/;
const MORNING = new Date(2026, 2, 10, 9, 0);
const AFTERNOON = new Date(2026, 2, 10, 14, 0);
const EVENING = new Date(2026, 2, 10, 20, 0);
const day = (d: number) => new Date(2026, 2, d, 9, 0);

const somchai = {
  user_id: "u2",
  title: "Dr.",
  name: "Somchai",
  surname: "Dee",
  role: "committee",
};
const malee = {
  user_id: "u3",
  name: "Malee",
  surname: "Wong",
  role: "committee",
};
const chair = { name: "Dr. Somchai Dee", position: "Committee chair" };
const plan = (id: string, title: string, over: object = {}) => ({
  dmp_id: id,
  title,
  status: "pending",
  draft: { title },
  versions: [],
  ...over,
});
const version = (number: number, over: object = {}) => ({
  number,
  status: "pending",
  created_at: day(2),
  ...over,
});
const task = (id: string, title: string, stage: string, end: Date) => ({
  task_id: id,
  title,
  lifecycle_stage: stage,
  end_date: end,
});
const progress = (id: string, name: string, title: string, over: object) => ({
  project: { project_id: id, project_name: name },
  plan: plan(`dmp-${id}`, title),
  overall: 40,
  done: 2,
  total: 5,
  overdue: 0,
  timeline: week(6, 12),
  ...over,
});

const week = (current: number, total: number) => ({
  key: "dashboard.timeline.week",
  vars: { current, total },
});

const fullResearcher = () => ({
  library: [
    plan("dmp-1", "Coral reef survey"),
    plan("dmp-2", "Village interviews"),
  ],
  dueThisWeek: [1, 2],
  overdue: [1],
  waitingOnCommittee: 1,
  planCounts: { pending: 1, approved: 1, draft: 1 },
  openTasks: [1, 2, 3],
  inProgressCount: 1,
  nextDue: { task: task("t1", "Back up raw files", "collect", day(12)) },
  upcoming: [
    {
      task: task("t0", "Clean field notes", "process", day(8)),
      state: "overdue",
      context: "Reef Project",
    },
    {
      task: task("t1", "Back up raw files", "collect", day(12)),
      state: "due_soon",
      context: "Reef Project",
    },
    {
      task: task("t2", "Deposit dataset", "share", day(25)),
      state: "upcoming",
      context: "Village interviews",
    },
  ],
  approvals: [
    {
      plan: plan("dmp-1", "Coral reef survey"),
      version: version(2),
      state: "in_review",
      projectName: "Reef Project",
      committee: [somchai, malee],
    },
    {
      plan: plan("dmp-2", "Village interviews"),
      version: version(1, {
        status: "rejected",
        approver: chair,
        note: "Name the repository.",
      }),
      state: "returned",
      committee: [somchai],
    },
    {
      plan: plan("dmp-3", "Soil cores"),
      version: version(1, { status: "approved", decided_at: day(5) }),
      state: "approved",
      projectName: "Soil Project",
      committee: [],
    },
  ],
  progress: [
    progress("p1", "Reef Project", "Coral reef survey", { overdue: 2 }),
    progress("p2", "Soil Project", "Soil cores", {
      total: 0,
      done: 0,
      overall: 0,
      timeline: { key: "dashboard.timeline.none" },
      plan: plan("dmp-3", "Soil cores", { active_version: 1 }),
    }),
    progress("p3", "Village Project", "Village interviews", {
      total: 0,
      done: 0,
      overall: 0,
      timeline: { key: "dashboard.timeline.ended" },
    }),
  ],
});

const quietResearcher = () => ({
  library: [plan("dmp-1", "Coral reef survey")],
  dueThisWeek: [],
  overdue: [],
  waitingOnCommittee: 0,
  planCounts: { pending: 0, approved: 0, draft: 0 },
  openTasks: [],
  inProgressCount: 0,
  nextDue: undefined,
  upcoming: [],
  approvals: [
    {
      plan: plan("dmp-2", "Village interviews"),
      version: version(1, { status: "rejected" }),
      state: "returned",
      committee: [],
    },
    {
      plan: plan("dmp-3", "Soil cores"),
      version: version(1, { status: "approved", approver: chair }),
      state: "approved",
      committee: [],
    },
    {
      plan: plan("dmp-1", "Coral reef survey"),
      version: version(1),
      state: "in_review",
      committee: [],
    },
  ],
  progress: [],
});

const awaiting = (id: string, title: string, over: object) => ({
  plan: plan(id, title),
  version: version(1),
  isRevision: false,
  daysWaiting: 0,
  changes: { major: 0, minor: 0 },
  timeline: week(2, 10),
  ...over,
});
const fullCommittee = () => ({
  waitingCount: 8,
  oldest: {
    plan: plan("dmp-1", "Coral reef survey"),
    version: version(2),
    daysWaiting: 9,
  },
  submittedThisWeek: 3,
  approvedByMe: 4,
  decisionCount: 6,
  returnedByMe: 2,
  overseenCount: 5,
  projectsWithOverdue: 2,
  awaiting: [
    awaiting("dmp-1", "Coral reef survey", {
      version: version(2),
      isRevision: true,
      daysWaiting: 9,
      researcher: { name: "Aran", surname: "Chai" },
      changes: { major: 2, minor: 1 },
    }),
    awaiting("dmp-2", "Village interviews", {
      daysWaiting: 4,
      timeline: { key: "dashboard.timeline.none" },
    }),
    awaiting("dmp-3", "Soil cores", { daysWaiting: 1 }),
    awaiting("dmp-4", "Old pilot", { daysWaiting: 0 }),
  ],
  decisions: [
    {
      plan: plan("dmp-5", "Bird counts"),
      version: version(3, {
        status: "rejected",
        decided_at: day(9),
        note: "Name the repository.",
      }),
    },
    {
      plan: plan("dmp-6", "Tide gauges"),
      version: version(1, { status: "approved", decided_at: day(1) }),
    },
  ],
  progress: [
    progress("p1", "Reef Project", "Coral reef survey", { overdue: 1 }),
  ],
});
const emptyCommittee = () => ({
  waitingCount: 0,
  oldest: undefined,
  submittedThisWeek: 0,
  approvedByMe: 0,
  decisionCount: 0,
  returnedByMe: 0,
  overseenCount: 0,
  projectsWithOverdue: 0,
  awaiting: [],
  decisions: [],
  progress: [],
});
const oneWaiting = (daysWaiting: number) => ({
  ...emptyCommittee(),
  waitingCount: 1,
  oldest: {
    plan: plan("dmp-1", "Coral reef survey"),
    version: version(1),
    daysWaiting,
  },
  submittedThisWeek: 1,
  approvedByMe: 1,
  decisionCount: 1,
  awaiting: [awaiting("dmp-1", "Coral reef survey", { daysWaiting })],
});

/** The person's own data, dates, and the product's name: shown as they are in any language. */
const DATA = () => [
  "Coral reef survey",
  "Village interviews",
  "Soil cores",
  "Old pilot",
  "Bird counts",
  "Tide gauges",
  "Reef Project",
  "Soil Project",
  "Village Project",
  "Clean field notes",
  "Back up raw files",
  "Deposit dataset",
  "Dr. Somchai Dee",
  "Somchai Dee",
  "Malee Wong",
  "Aran Chai",
  "Aran",
  `${chair.name} (${chair.position})`,
  "Name the repository.",
  "Unsaved survey",
  "DMP-Researcher",
  // Technical names, the same in Thai: a standard, a file format, a size.
  "maDMP",
  ".docx",
  "20MB",
  ...[MORNING, AFTERNOON, EVENING].map((d) => format(d, "EEEE, MMMM d")),
  format(day(12), "EEE, MMM d"),
  ...[day(2), day(9), day(1)].map((d) =>
    formatDistanceToNow(d, { addSuffix: true }),
  ),
];
const MONTHS = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g;
/**
 * Pieces drawn by parts outside this batch, named so they can't hide
 * anything else: the token count's "Unlimited" (quotaStore's
 * formatTokensLeft).
 */
const OUTSIDE: [RegExp, string][] = [
  [/^text:Unlimited$/, "quotaStore.formatTokensLeft"],
];
const englishIn = (entry: string) => {
  let rest = entry;
  for (const [pattern] of OUTSIDE) rest = rest.replace(pattern, "");
  rest = rest.slice(rest.indexOf(":") + 1);
  for (const d of [...DATA()]
    .filter(Boolean)
    .sort((x, y) => y.length - x.length))
    rest = rest.split(d).join(" ");
  rest = rest.replace(MONTHS, " ").replace(/\b[A-Z]{2,}\b/g, " ");
  // "v2" has no run of two letters, but is English all the same.
  return /[A-Za-z]{2,}/.test(rest) || /\bv\d/.test(rest);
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

const show = (page: React.ReactElement) =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <MemoryRouter>{page}</MemoryRouter>
      </HelmetProvider>,
    ),
  );
const at = (now: Date) => vi.setSystemTime(now);
const signedOut = () => useAuthStore.setState({ user: null } as never);

const states: Record<string, () => Promise<void>> = {
  "researcher, first visit": async () => {
    library.plans = [];
    researcher.data = { ...quietResearcher(), library: [] };
    await show(<Home />);
  },
  "researcher, a busy morning, a draft to pick up": async () => {
    researcher.data = fullResearcher();
    await show(<Home />);
  },
  "researcher, a quiet afternoon, signed out": async () => {
    at(AFTERNOON);
    signedOut();
    useDmpStore.setState({ lastActiveDmpId: null } as never);
    useQuotaStore.setState({ quota: null } as never);
    researcher.data = quietResearcher();
    await show(<Home />);
  },
  "researcher, an evening with one thing, no token limit": async () => {
    at(EVENING);
    useQuotaStore.setState({ quota: { limit: 0, used: 12500 } } as never);
    researcher.data = {
      ...quietResearcher(),
      dueThisWeek: [1],
      openTasks: [1],
      inProgressCount: 1,
    };
    await show(<Home />);
  },
  "researcher, two things, an untitled draft": async () => {
    library.plans = [
      plan("dmp-9", "", {
        status: "draft",
        draft: { title: "  ", description: "Some notes" },
      }),
    ];
    useDmpStore.setState({ lastActiveDmpId: "dmp-9" } as never);
    researcher.data = {
      ...quietResearcher(),
      overdue: [1, 2],
      waitingOnCommittee: 2,
      openTasks: [1, 2],
      inProgressCount: 2,
    };
    await show(<Home />);
  },
  "committee, a full queue": async () => {
    committee.data = fullCommittee();
    await show(<CommitteeHome />);
  },
  "committee, nothing waiting, signed out": async () => {
    at(EVENING);
    signedOut();
    committee.data = emptyCommittee();
    await show(<CommitteeHome />);
  },
  "committee, one plan since two days": async () => {
    at(AFTERNOON);
    committee.data = oneWaiting(2);
    await show(<CommitteeHome />);
  },
  "committee, one plan from today": async () => {
    committee.data = oneWaiting(0);
    await show(<CommitteeHome />);
  },
  "landing, signed out": async () => {
    signedOut();
    await show(<Landing />);
  },
  "landing, signed in": () => show(<Landing />),
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  at(MORNING);
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  useAuthStore.setState({
    user: {
      user_id: "u1",
      name: "Aran",
      surname: "Chai",
      email: "aran@example.org",
      role: "researcher",
    },
  } as never);
  library.plans = [
    plan("dmp-8", "Unsaved survey", {
      status: "draft",
      draft: { title: "Unsaved survey", description: "Some notes" },
    }),
  ];
  useDmpStore.setState({ lastActiveDmpId: "dmp-8" } as never);
  useQuotaStore.setState({ quota: { limit: 200000, used: 50000 } } as never);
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
        path.join(
          process.cwd(),
          "src/pages/home/dashboardEnglish.fixture.json",
        ),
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

  for (const state of [
    "researcher, a busy morning, a draft to pick up",
    "committee, a full queue",
    "landing, signed out",
  ]) {
    it(`follows a change of language while it shows: ${state}`, async () => {
      await states[state]();
      act(() => useLocaleStore.getState().setLocale("th"));
      expect(notThai(seen())).toEqual([]);
      act(() => useLocaleStore.getState().setLocale("en"));
      expect(seen()).toEqual(before[state]);
    });
  }

  for (const [state, english] of [
    [
      "researcher, a busy morning, a draft to pick up",
      "Dashboard | DMP-Researcher",
    ],
    ["committee, a full queue", "Dashboard | DMP-Researcher"],
    [
      "landing, signed out",
      "DMP-Researcher | Data management plans, drafted with AI",
    ],
  ] as const) {
    it(`the page title: ${state}`, async () => {
      await states[state]();
      await vi.waitFor(() => expect(document.title).toBe(english));
      act(() => useLocaleStore.getState().setLocale("th"));
      await vi.waitFor(() => expect(document.title).toMatch(THAI));
      expect(document.title).toContain("DMP-Researcher");
    });
  }
});

describe("the words fit the numbers", () => {
  /** A key's words, once the key exists (before this change it doesn't). */
  const say = (key: string, vars?: Record<string, string | number>) =>
    Object.prototype.hasOwnProperty.call(messages, key)
      ? translate(key as MessageKey, vars)
      : `(no ${key})`;
  const texts = () => seen().map((e) => e.slice(e.indexOf(":") + 1));

  it("the greeting follows the hour, in Thai", async () => {
    useLocaleStore.setState({ locale: "th" });
    for (const [now, key] of [
      [MORNING, "dash.morning"],
      [AFTERNOON, "dash.afternoon"],
      [EVENING, "dash.evening"],
    ] as const) {
      at(now);
      researcher.data = quietResearcher();
      await show(<Home />);
      expect(texts()).toContain(
        say(key) + say("dash.toName", { name: "Aran" }),
      );
    }
  });

  it("the committee's waits, in Thai", async () => {
    useLocaleStore.setState({ locale: "th" });
    committee.data = fullCommittee();
    await show(<CommitteeHome />);
    expect(texts()).toEqual(
      expect.arrayContaining([
        say("committee.waitingMany", {
          count: 8,
          days: say("committee.day.other", { count: 9 }),
        }),
        say("committee.day.other", { count: 9 }),
        say("awaiting.daysWaiting", { count: 9 }),
        say("committee.day.one"),
        say("awaiting.today"),
      ]),
    );
  });
});

describe("a plan's timeline, worded by the page", () => {
  /**
   * Each kind of timeline, word for word in English as before (the start
   * date as "MMM d, yyyy") and in Thai, with the date put into Thai too.
   */
  const cases = [
    [week(6, 12), "Week 6 of 12", "สัปดาห์ที่ 6 จาก 12"],
    [
      { key: "dashboard.timeline.none" },
      "No timeline set",
      "ยังไม่ได้กำหนดช่วงเวลา",
    ],
    [
      { key: "dashboard.timeline.ended" },
      "Timeline ended",
      "สิ้นสุดช่วงเวลาแล้ว",
    ],
    [
      { key: "dashboard.timeline.starts", date: new Date(2026, 8, 1) },
      "Starts Sep 1, 2026",
      "เริ่ม 1 ก.ย. 2569",
    ],
    [
      { key: "dashboard.timeline.starts", date: new Date(2027, 4, 23) },
      "Starts May 23, 2027",
      "เริ่ม 23 พ.ค. 2570",
    ],
  ] as const;

  for (const [timeline, english, thai] of cases) {
    it(`project progress: ${english}`, async () => {
      await show(
        <ProjectProgressList
          items={
            [
              progress("p1", "Reef Project", "Coral reef survey", { timeline }),
            ] as never
          }
        />,
      );
      expect(seen()).toContain(`text:${english}`);
      act(() => useLocaleStore.getState().setLocale("th"));
      expect(seen()).toContain(`text:${thai}`);
      expect(seen().join("\n")).not.toContain(english);
    });

    it(`awaiting review: ${english}`, async () => {
      const item = awaiting("dmp-1", "Coral reef survey", { timeline });
      await show(<AwaitingReviewList items={[item] as never} total={1} />);
      expect(seen()).toContain(`text:DMP v1 · first submission · ${english}`);
      act(() => useLocaleStore.getState().setLocale("th"));
      expect(seen()).toContain(
        `text:${translate("awaiting.version" as MessageKey, { number: 1 })} · ${translate("awaiting.first" as MessageKey)} · ${thai}`,
      );
    });
  }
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
