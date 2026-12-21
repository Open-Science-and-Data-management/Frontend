import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccessToken } from "@/api/http";
import { useAiThread } from "@/store/aiThread";
import { useAuthStore } from "@/store/authStore";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";

/**
 * u1 starts something, signs out, u2 signs in, and then the server's answer
 * to u1 arrives: a success. Done once for every request the operation makes,
 * u2 signing in while that one is out. Nothing further may be sent (it would
 * carry u2's token), nothing in u2's stores may change, though they hold the
 * same plan and tasks by id, and nothing may be reported.
 *
 * The API modules and the HTTP client are the real ones; only `fetch` is
 * played, and it records whose token each request carried. What this can't
 * show is a request already out being sent again by the client itself.
 */

interface Sent {
  who: string;
  call: string;
}
let sent: Sent[];
let answers: Record<string, () => Response>;
/** The nth sending of this call waits to be let go. */
let held: { call: string; nth: number } | null;
let arrived: Promise<void>;
let letGo: () => void;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
const refuse = (status: number, code: string, more: object = {}) =>
  json({ error: { code, message: code, ...more } }, status);
const streamed = (event: object) =>
  new Response(
    `data: ${JSON.stringify({ event: "done", usage: {}, ...event })}\n\n`,
  );

const plan = (over: object = {}) => ({
  object: "dmp",
  dmp_id: "dmp-1",
  project_id: "p1",
  title: "Plan",
  description: "",
  language: "eng",
  status: "draft",
  plan_mode: "institutional",
  active_version: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-02T00:00:00.000Z",
  archived_at: null,
  researcher: { user_id: "u1", name: "Aran" },
  draft: { title: "Plan", language: "tha" },
  draft_revision: 3,
  versions: [],
  ...over,
});
const waiting = {
  number: 2,
  status: "pending",
  edit_type: "major",
  changes: [],
  snapshot: { title: "Plan" },
  created_at: "2026-01-01T00:00:00.000Z",
  minor_edits: [],
};
const task = (title: string) =>
  ({
    task_id: "t1",
    dmp_id: "dmp-1",
    title,
    status: "todo",
    checklist: [],
  }) as never;
const offer = {
  offer_id: "o1",
  dmp_id: "dmp-1",
  created_at: new Date(),
  items: [],
};
const entry = (text: string) => ({
  object: "ai_thread_entry",
  entry_id: "e1",
  dmp_id: "dmp-1",
  kind: "assistant",
  content: { text },
  token_count: 1,
  decision: null,
  hidden: false,
  created_at: "2026-01-01T00:00:00.000Z",
});

const signIn = (userId: string | null) => {
  setAccessToken(userId && `token-${userId}`);
  useAuthStore.setState({
    userId,
    user: userId
      ? { user_id: userId, role: "researcher", name: userId, surname: "" }
      : null,
  } as never);
};
/** u2's own copies of the same plan, tasks and conversation. */
const takeOver = () => {
  signIn(null);
  signIn("u2");
  useTaskStore.setState({
    tasks: [task("as u2 sees it")],
    reopenOffers: [offer],
  });
  useAiThread.setState({ raw: { "dmp-1": [entry("as u2 sees it")] } as never });
  useDmpStore.setState({
    dmps: [{ dmp_id: "dmp-1", title: "as u2 sees it", versions: [] }],
    openDmpId: "dmp-1",
    lastActiveDmpId: "dmp-1",
    draft: { title: "u2's edits" },
    draftRevision: 9,
    saveState: "saved",
  } as never);
};
const stores = () =>
  [useTaskStore, useAiThread, useDmpStore, useProjectStore, useToastStore].map(
    (s) => ({ ...s.getState() }),
  );
const settled = async () => {
  for (let i = 0; i < 5; i++) await new Promise<void>((r) => setTimeout(r));
};
/** Everything sent, but reading one's own AI budget. */
const calls = (who: string) =>
  sent
    .filter((s) => s.who === who && s.call !== "GET /ai/quota")
    .map((s) => s.call);

const openAsU1 = async (over: object = {}) => {
  answers["GET /dmps/dmp-1"] = () => json(plan(over));
  useDmpStore.getState().openDmp("dmp-1");
  await vi.waitFor(() => expect(useDmpStore.getState().opening).toBe(false));
  sent = [];
};
const type = () =>
  useDmpStore.getState().setField("dmp-1", "description", "Typed by u1");
const dmp = () => useDmpStore.getState();

beforeEach(() => {
  localStorage.clear();
  sent = [];
  held = null;
  arrived = new Promise((there) => {
    const gate = new Promise<void>((go) => (letGo = go));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string, init: RequestInit = {}) => {
        const path = String(input)
          .replace(/^.*?\/api/, "")
          .split("?")[0];
        const call = `${init.method ?? "GET"} ${path}`;
        const auth = (init.headers as Record<string, string>)?.Authorization;
        sent.push({
          who: auth?.replace("Bearer token-", "") ?? "nobody",
          call,
        });
        const answer = answers[call]?.() ?? json({ data: [], has_more: false });
        const nth = sent.filter((s) => s.call === call).length;
        if (held?.call === call && held.nth === nth) {
          there();
          await gate;
        }
        return answer;
      }),
    );
  });
  answers = {
    "PUT /dmps/dmp-1/draft": () =>
      json({ draft_revision: 4, draft: { title: "Plan" } }),
    "GET /ai/quota": () => json({ limit: 0, used: 0, resets_at: null }),
  };
  signIn("u1");
  useQuotaStore.setState({ quota: null });
  useToastStore.setState({ toasts: [] });
  useProjectStore.setState({ projects: [] });
});
afterEach(() => {
  dmp().abandonUnsaved();
  signIn(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

interface Operation {
  prepare?: () => unknown;
  start: () => unknown;
  /** What it sends, in order, when nobody interrupts it. */
  sends: string[];
  /** What it says of itself when it's done, and when u2 took over. */
  done: unknown;
  dropped: unknown;
  /** Requests past these belong to what it leaves running, not to it. */
  steps?: number;
}
const review = () => {
  answers["GET /dmps/dmp-1"] = () => json(plan({ versions: [waiting] }));
  answers["POST /dmps/dmp-1/versions/2/approve"] = () => json(waiting);
  answers["POST /dmps/dmp-1/versions/2/reject"] = () => json(waiting);
};
const approver = { position: "Chair" } as never;
const thread = () =>
  useAiThread.setState({
    raw: { "dmp-1": [entry("u1's")] } as never,
    threads: {
      "dmp-1": [
        {
          id: "e1",
          kind: "assistant",
          text: "",
          at: new Date(),
          proposals: [{ id: "x", status: "accepted" }],
        },
      ],
    } as never,
  });

const operations: Record<string, Operation> = {
  "deleting a task": {
    prepare: () => useTaskStore.setState({ tasks: [task("T")] }),
    start: () => useTaskStore.getState().deleteTask("t1"),
    sends: ["DELETE /tasks/t1"],
    done: true,
    dropped: false,
  },
  "reopening from an offer": {
    prepare: () => useTaskStore.setState({ reopenOffers: [offer] }),
    start: () => useTaskStore.getState().reopenFromOffer("o1", ["t1"]),
    sends: ["POST /reopen-offers/o1/accept", "GET /tasks"],
    done: 1,
    dropped: 0,
  },
  "dismissing an offer": {
    prepare: () => useTaskStore.setState({ reopenOffers: [offer] }),
    start: () => useTaskStore.getState().dismissReopenOffer("o1"),
    sends: ["POST /reopen-offers/o1/dismiss"],
    done: undefined,
    dropped: undefined,
  },
  "deciding on a suggestion": {
    prepare: () => {
      thread();
      answers["PUT /dmps/dmp-1/ai-thread/e1"] = () =>
        json(entry("saved for u1"));
    },
    start: () => useAiThread.getState().updateEntry("dmp-1", "e1", (e) => e),
    sends: ["PUT /dmps/dmp-1/ai-thread/e1"],
    done: undefined,
    dropped: undefined,
  },
  "approving a plan": {
    prepare: review,
    start: () => dmp().approveDmp("dmp-1", approver),
    sends: [
      "GET /dmps/dmp-1",
      "POST /dmps/dmp-1/versions/2/approve",
      "GET /dmps/dmp-1",
    ],
    done: true,
    dropped: false,
  },
  "sending a plan back": {
    prepare: review,
    start: () => dmp().returnDmp("dmp-1", approver, "No"),
    sends: [
      "GET /dmps/dmp-1",
      "POST /dmps/dmp-1/versions/2/reject",
      "GET /dmps/dmp-1",
    ],
    done: true,
    dropped: false,
  },
  "archiving a draft, its last save on the way": {
    prepare: async () => {
      await openAsU1();
      answers["POST /dmps/dmp-1/archive"] = () => json(plan());
      type();
    },
    start: () => {
      void dmp().flushDraft("dmp-1");
      return dmp().closeDraft("dmp-1");
    },
    sends: ["PUT /dmps/dmp-1/draft", "POST /dmps/dmp-1/archive"],
    done: "archived",
    dropped: "kept",
  },
  "discarding edits to a submitted plan": {
    prepare: async () => {
      await openAsU1({ versions: [waiting] });
      answers["POST /dmps/dmp-1/draft/discard"] = () => json(plan());
    },
    start: () => dmp().closeDraft("dmp-1"),
    sends: ["POST /dmps/dmp-1/draft/discard", "GET /dmps/dmp-1"],
    done: "discarded",
    dropped: "kept",
  },
  "starting a plan by hand": {
    prepare: () => {
      const made = { dmp_id: "dmp-9", draft: { title: "" }, language: null };
      answers["POST /dmps"] = () => json(plan(made));
      answers["GET /dmps/dmp-9"] = () => json(plan(made));
      answers["PUT /dmps/dmp-9/draft"] = () =>
        json({ draft_revision: 4, draft: { language: "tha" } });
    },
    start: () => dmp().startManual("p1"),
    sends: ["POST /dmps", "PUT /dmps/dmp-9/draft", "GET /dmps/dmp-9"],
    steps: 2,
    done: "dmp-9",
    dropped: undefined,
  },
  "restoring an archived plan that's open": {
    prepare: async () => {
      await openAsU1();
      answers["POST /dmps/dmp-1/unarchive"] = () => json(plan());
    },
    start: () => dmp().unarchiveDmp("dmp-1"),
    sends: ["POST /dmps/dmp-1/unarchive", "GET /dmps/dmp-1"],
    done: true,
    dropped: false,
  },
  "submitting a plan with edits to save": {
    prepare: async () => {
      await openAsU1();
      answers["POST /dmps/dmp-1/submit"] = () => json(plan());
      type();
    },
    start: () => dmp().submitForApproval("dmp-1"),
    sends: [
      "PUT /dmps/dmp-1/draft",
      "POST /dmps/dmp-1/submit",
      "GET /dmps/dmp-1",
    ],
    done: true,
    dropped: false,
  },
  "rewording a field with edits to save": {
    prepare: async () => {
      await openAsU1();
      answers["POST /dmps/dmp-1/ai/regenerate-field"] = () => streamed({});
      type();
    },
    start: () =>
      dmp().regenerateField("dmp-1", "description", "Description", {
        kind: "formal",
      }),
    sends: [
      "PUT /dmps/dmp-1/draft",
      "POST /dmps/dmp-1/ai/regenerate-field",
      "GET /dmps/dmp-1/ai-thread",
    ],
    done: undefined,
    dropped: undefined,
  },
  "redrafting the open plan": {
    prepare: async () => {
      await openAsU1();
      answers["POST /ai/analyze-proposal"] = () =>
        streamed({ dmp_id: "dmp-1" });
      type();
    },
    start: () =>
      dmp()
        .analyzeProposal({ projectId: "p1", fileId: "f1", replace: "dmp-1" })
        .then(
          (r) => r.opened,
          (e: { code?: string }) => e.code === "closed" && false,
        ),
    sends: [
      "PUT /dmps/dmp-1/draft",
      "POST /ai/analyze-proposal",
      "GET /dmps/dmp-1",
      // The library, both halves, refreshed after.
      "GET /dmps",
      "GET /dmps",
    ],
    steps: 3,
    done: true,
    dropped: false,
  },
};

describe("u2 signing in at each step of what u1 started", () => {
  for (const [name, op] of Object.entries(operations)) {
    it(`${name}: control, with no change of person it runs to the end as u1`, async () => {
      await op.prepare?.();
      expect(await op.start()).toEqual(op.done);
      await settled();
      expect(calls("u1")).toEqual(op.sends);
      expect(calls("u2")).toEqual([]);
    });
    op.sends.slice(0, op.steps).forEach((call, i, all) => {
      it(`${name}: during step ${i + 1}, ${call}`, async () => {
        await op.prepare?.();
        held = {
          call,
          nth: all.slice(0, i + 1).filter((c) => c === call).length,
        };
        // `prepare` may have sent the same call already.
        sent = [];
        const running = op.start();
        await arrived;
        takeOver();
        const before = stores();
        letGo();
        const outcome = await running;
        await settled();
        expect(calls("u2")).toEqual([]);
        expect(calls("u1")).toEqual(op.sends.slice(0, i + 1));
        expect(stores()).toEqual(before);
        expect(outcome).toEqual(op.dropped);
      });
    });
  }
});

describe("a save of u1's sent again", () => {
  const saving = async (refusal: () => Response) => {
    await openAsU1();
    answers["PUT /dmps/dmp-1/draft"] = () => {
      const first = sent.filter((s) => s.call.startsWith("PUT")).length === 1;
      return first ? refusal() : json({ draft_revision: 8, draft: {} });
    };
    type();
    held = { call: "PUT /dmps/dmp-1/draft", nth: 1 };
    const saved = dmp().flushDraft("dmp-1");
    await arrived;
    return saved;
  };
  const refusals: Record<string, () => Response> = {
    "someone else saved first": () =>
      refuse(409, "draft_conflict", {
        draft: { title: "Theirs" },
        draft_revision: 7,
      }),
    "one part was refused": () =>
      refuse(422, "field_invalid", { param: "/draft/description" }),
  };
  for (const [why, refusal] of Object.entries(refusals)) {
    it(`${why}: control, sent again as u1`, async () => {
      await openAsU1();
      const saved = saving(refusal);
      await vi.waitFor(() =>
        expect(calls("u1")).toContain("PUT /dmps/dmp-1/draft"),
      );
      letGo();
      await saved;
      await settled();
      expect(calls("u1")).toEqual([
        "PUT /dmps/dmp-1/draft",
        "PUT /dmps/dmp-1/draft",
      ]);
    });
    it(`${why}: not sent again as u2`, async () => {
      const saved = saving(refusal);
      await arrived;
      takeOver();
      const before = stores();
      letGo();
      await saved;
      await settled();
      expect(calls("u2")).toEqual([]);
      expect(stores()).toEqual(before);
      // u1's edits are still kept for u1.
      expect(JSON.stringify(localStorage)).toContain("Typed by u1");
    });
  }
});

it("submitting a plan u1 had left for another one: not sent as u2", async () => {
  await openAsU1();
  answers["GET /dmps/dmp-2"] = () => json(plan({ dmp_id: "dmp-2" }));
  type();
  held = { call: "PUT /dmps/dmp-1/draft", nth: 1 };
  const submitting = dmp().submitForApproval("dmp-1");
  await arrived;
  dmp().openDmp("dmp-2");
  takeOver();
  letGo();
  expect(await submitting).toBe(false);
  await settled();
  expect(calls("u2")).toEqual([]);
});
