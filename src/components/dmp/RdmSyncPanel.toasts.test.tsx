import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/rdmApi", async () => {
  const actual =
    await vi.importActual<typeof import("@/api/rdmApi")>("@/api/rdmApi");
  return { ...actual, getRdmSync: vi.fn(), requestRdmSync: vi.fn() };
});

import { ApiError } from "@/api/http";
import { NOTHING_TO_SEND, getRdmSync, requestRdmSync } from "@/api/rdmApi";
import { Toaster } from "@/components/ui/toast";
import { setSessionUserId } from "@/config/current-user";
import { useLocale, useLocaleStore } from "@/i18n";
import type { RdmSync } from "@/schemas/rdm";
import { useAuthStore } from "@/store/authStore";
import { useToastStore } from "@/store/toastStore";
import { RDM_POLL_MS, RdmSyncPanel } from "./RdmSyncPanel";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const get = vi.mocked(getRdmSync);
const send = vi.mocked(requestRdmSync);

let panelHost: HTMLDivElement;
let toastHost: HTMLDivElement;
let panelRoot: Root;
let toastRoot: Root;
let raised: string[];
let stopRecording: () => void;

const sync = (over: Partial<RdmSync> = {}): RdmSync => ({
  object: "rdm_sync",
  dmp_id: "p1",
  status: "queued",
  version_number: 2,
  synced_version: null,
  attempts: 0,
  max_attempts: 6,
  next_attempt_at: null,
  last_error: null,
  rdm_url: null,
  synced_at: null,
  worker_enabled: true,
  ...over,
});
const QUEUED = sync({ status: "queued" });
const SENDING = sync({ status: "sending", attempts: 1 });
const SYNCED = sync({
  status: "synced",
  synced_version: 2,
  attempts: 1,
  synced_at: new Date(2026, 11, 15, 15, 0).toISOString(),
});
const FAILED = sync({
  status: "failed",
  attempts: 6,
  last_error: "GRDM 503: Service Unavailable",
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const signInAs = (role: string) =>
  useAuthStore.setState({
    userId: "u1",
    user: {
      user_id: "u1",
      name: "Aran",
      surname: "Chai",
      email: "aran@example.org",
      role,
      account_type: "institutional",
    },
  } as never);

const Shell = ({ dmpId }: { dmpId: string }) => {
  useLocale();
  return <RdmSyncPanel dmpId={dmpId} />;
};
const show = (dmpId = "p1") =>
  act(async () => panelRoot.render(<Shell dmpId={dmpId} />));
const leave = () => act(() => panelRoot.render(<></>));
const speak = (locale: "en" | "th") =>
  act(() => useLocaleStore.getState().setLocale(locale));
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const settle = () => act(async () => {});
const panelText = () => panelHost.querySelector("section")?.textContent ?? "";
const sendButton = () =>
  panelHost.querySelector<HTMLButtonElement>('button[data-rdm-action="send"]');
const press = (el: HTMLElement | null) =>
  act(async () => {
    el!.click();
  });
const toasts = () => useToastStore.getState().toasts;
const toastText = () => toastHost.textContent ?? "";
const titles = () => raised;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  get.mockReset();
  send.mockReset();
  setSessionUserId("u1");
  signInAs("researcher");
  useLocaleStore.getState().setLocale("en");
  useToastStore.setState({ toasts: [] });
  raised = [];
  stopRecording = useToastStore.subscribe((now, before) => {
    const known = new Set(before.toasts.map((t) => t.id));
    for (const t of now.toasts)
      if (!known.has(t.id)) raised.push(t.messages?.title?.key ?? t.title);
  });
  panelHost = document.createElement("div");
  toastHost = document.createElement("div");
  document.body.append(panelHost, toastHost);
  panelRoot = createRoot(panelHost);
  toastRoot = createRoot(toastHost);
  act(() => toastRoot.render(<Toaster />));
});

afterEach(() => {
  stopRecording();
  act(() => panelRoot.unmount());
  act(() => toastRoot.unmount());
  panelHost.remove();
  toastHost.remove();
  vi.useRealTimers();
});

describe("opening the page", () => {
  it.each([
    ["synced", SYNCED],
    ["failed", FAILED],
    ["queued", QUEUED],
    ["sending", SENDING],
  ])("already %s: no toast", async (_name, first) => {
    get.mockResolvedValue(first);
    await show();
    await pass(RDM_POLL_MS * 3);
    expect(titles()).toEqual([]);
  });

  it("opened again after it was sent: no second toast", async () => {
    get.mockResolvedValueOnce(QUEUED).mockResolvedValueOnce(SYNCED);
    await show();
    await pass(RDM_POLL_MS);
    expect(titles()).toEqual(["rdm.toast.sent"]);
    await leave();
    get.mockResolvedValue(SYNCED);
    await show();
    await pass(RDM_POLL_MS * 3);
    expect(titles()).toEqual(["rdm.toast.sent"]);
  });

  it("moving between plans or pages that show the panel: no toast from the new one", async () => {
    get.mockResolvedValueOnce(QUEUED).mockResolvedValueOnce(SYNCED);
    await show("p1");
    await pass(RDM_POLL_MS);
    get.mockResolvedValue(SYNCED);
    await show("p2");
    await pass(RDM_POLL_MS * 3);
    await show("p1");
    await pass(RDM_POLL_MS * 3);
    expect(titles()).toEqual(["rdm.toast.sent"]);
  });
});

describe("following a plan on its way", () => {
  it("seen going from queued to synced: one success toast", async () => {
    get.mockResolvedValueOnce(QUEUED).mockResolvedValueOnce(SYNCED);
    await show();
    expect(titles()).toEqual([]);
    await pass(RDM_POLL_MS);
    expect(titles()).toEqual(["rdm.toast.sent"]);
    expect(toastText()).toContain("Sent to GakuNin RDM");
    expect(toasts()[0].variant).not.toBe("destructive");
  });

  it("seen going from sending to failed: one failure toast", async () => {
    get.mockResolvedValueOnce(SENDING).mockResolvedValueOnce(FAILED);
    await show();
    await pass(RDM_POLL_MS);
    expect(titles()).toEqual(["rdm.toast.failed"]);
    expect(toastText()).toContain("Couldn't send, see details");
    expect(toasts()[0].variant).toBe("destructive");
  });

  it("the same status seen again and again: no toast until it changes, then one", async () => {
    get
      .mockResolvedValueOnce(QUEUED)
      .mockResolvedValueOnce(QUEUED)
      .mockResolvedValueOnce(SENDING)
      .mockResolvedValueOnce(SENDING)
      .mockResolvedValueOnce(SYNCED);
    await show();
    await pass(RDM_POLL_MS * 3);
    expect(titles()).toEqual([]);
    await pass(RDM_POLL_MS);
    expect(titles()).toEqual(["rdm.toast.sent"]);
    await pass(RDM_POLL_MS * 5);
    expect(get).toHaveBeenCalledTimes(5);
    expect(titles()).toEqual(["rdm.toast.sent"]);
  });

  it("a check that failed in between: still one toast once it's sent", async () => {
    get
      .mockResolvedValueOnce(QUEUED)
      .mockRejectedValueOnce(
        new ApiError({ status: 503, code: "unavailable", message: "down" }),
      )
      .mockResolvedValueOnce(SYNCED);
    await show();
    await pass(RDM_POLL_MS * 2);
    expect(titles()).toEqual(["rdm.toast.sent"]);
  });

  it("sent after the page was left: no toast", async () => {
    const answer = deferred<RdmSync>();
    get.mockResolvedValueOnce(QUEUED).mockReturnValueOnce(answer.promise);
    await show();
    await pass(RDM_POLL_MS);
    await leave();
    await act(async () => answer.resolve(SYNCED));
    expect(titles()).toEqual([]);
  });

  it("sent after the person signed out: no toast", async () => {
    const answer = deferred<RdmSync>();
    get.mockResolvedValueOnce(QUEUED).mockReturnValueOnce(answer.promise);
    await show();
    await pass(RDM_POLL_MS);
    act(() => setSessionUserId(null));
    await act(async () => answer.resolve(SYNCED));
    expect(titles()).toEqual([]);
  });
});

describe("sending again", () => {
  it("answered 202 (queued): only that it's sending, never that it was sent", async () => {
    get.mockResolvedValue(FAILED);
    send.mockResolvedValue(QUEUED);
    await show();
    await press(sendButton());
    expect(titles()).toEqual(["rdm.toast.sending"]);
    expect(toastText()).toContain("Sending to GakuNin RDM");
    expect(toastText()).not.toContain("Sent to GakuNin RDM");
  });

  it("then seen synced: the success toast comes after", async () => {
    get.mockResolvedValueOnce(FAILED).mockResolvedValueOnce(SYNCED);
    send.mockResolvedValue(QUEUED);
    await show();
    await press(sendButton());
    expect(titles()).toEqual(["rdm.toast.sending"]);
    await pass(RDM_POLL_MS);
    expect(titles()).toEqual(["rdm.toast.sending", "rdm.toast.sent"]);
  });

  it("then seen failed again: the failure toast comes after", async () => {
    get.mockResolvedValueOnce(FAILED).mockResolvedValueOnce(FAILED);
    send.mockResolvedValue(QUEUED);
    await show();
    await press(sendButton());
    await pass(RDM_POLL_MS);
    expect(titles()).toEqual(["rdm.toast.sending", "rdm.toast.failed"]);
  });

  it("the request failed: says it couldn't send, with why", async () => {
    get.mockResolvedValue(FAILED);
    send.mockRejectedValue(
      new ApiError({ status: 503, code: "unavailable", message: "down" }),
    );
    await show();
    await press(sendButton());
    expect(titles()).toEqual(["rdm.toast.sendFailed"]);
    expect(toasts()[0].variant).toBe("destructive");
    expect(toastText()).toContain("Couldn't send");
    expect(toastText()).not.toContain("Sending to GakuNin RDM");
  });

  it("refused as not the committee's plan: says it couldn't send, and why", async () => {
    signInAs("committee");
    get.mockResolvedValue(FAILED);
    send.mockRejectedValue(
      new ApiError({ status: 403, code: "plan_not_reviewable", message: "no" }),
    );
    await show();
    await press(sendButton());
    expect(titles()).toEqual(["rdm.toast.sendFailed"]);
    expect(toastText()).toContain("You can't send this plan to GakuNin RDM.");
  });

  it("nothing to send: no toast", async () => {
    get.mockResolvedValue(FAILED);
    send.mockResolvedValue(NOTHING_TO_SEND);
    await show();
    await press(sendButton());
    expect(titles()).toEqual([]);
  });

  it("answered after the person signed out: no toast", async () => {
    const answer = deferred<RdmSync>();
    get.mockResolvedValue(FAILED);
    send.mockReturnValue(answer.promise);
    await show();
    await press(sendButton());
    act(() => setSessionUserId(null));
    await act(async () => answer.resolve(QUEUED));
    expect(titles()).toEqual([]);
  });
});

describe("in either language", () => {
  it.each([
    ["en", "Sent to GakuNin RDM", "ส่งแผนไป GakuNin RDM แล้ว"],
    ["th", "ส่งแผนไป GakuNin RDM แล้ว", "Sent to GakuNin RDM"],
  ] as const)(
    "a toast shown follows the language as it changes (%s)",
    async (to, shown, gone) => {
      get.mockResolvedValueOnce(QUEUED).mockResolvedValueOnce(SYNCED);
      await speak(to === "en" ? "th" : "en");
      await show();
      await pass(RDM_POLL_MS);
      await speak(to);
      expect(toastText()).toContain(shown);
      expect(toastText()).not.toContain(gone);
    },
  );

  it.each([
    [
      "rdm.toast.sending",
      "Sending to GakuNin RDM",
      "กำลังส่งแผนไป GakuNin RDM",
    ],
    ["rdm.toast.sendFailed", "Couldn't send", "ส่งไม่สำเร็จ"],
    [
      "rdm.toast.failed",
      "Couldn't send, see details",
      "ส่งไม่สำเร็จ ดูรายละเอียดที่แผง GakuNin RDM",
    ],
  ] as const)("%s in English and Thai", async (key, en, th) => {
    act(() => {
      useToastStore.getState().toast({ title: { key } });
    });
    expect(toastText()).toContain(en);
    await speak("th");
    expect(toastText()).toContain(th);
  });
});

describe("when it was last sent", () => {
  it("in English: the version sent and when, to the minute", async () => {
    get.mockResolvedValue(SYNCED);
    await show();
    expect(panelText()).toContain("DMP v2 · Last sent 15 Dec 2026, 15:00");
  });

  it("in Thai: the version sent and when, to the minute", async () => {
    get.mockResolvedValue(SYNCED);
    await speak("th");
    await show();
    expect(panelText()).toContain("DMP v2 · ส่งล่าสุด 15 ธ.ค. 2569 15:00");
  });

  it("the version that was sent, not a newer one waiting", async () => {
    get.mockResolvedValue({ ...SYNCED, version_number: 3 });
    await show();
    expect(panelText()).toContain("DMP v2 · Last sent");
    expect(panelText()).not.toContain("DMP v3");
  });

  it("follows the language as it changes", async () => {
    get.mockResolvedValue(SYNCED);
    await show();
    await speak("th");
    expect(panelText()).toContain("ส่งล่าสุด 15 ธ.ค. 2569 15:00");
    expect(panelText()).not.toContain("Last sent");
  });

  it("says nothing about tasks", async () => {
    get.mockResolvedValue(SYNCED);
    await show();
    expect(panelText()).not.toMatch(/task/i);
    await speak("th");
    expect(panelText()).not.toContain("งาน");
  });

  it("no time on record: no last-sent line", async () => {
    get.mockResolvedValue({ ...SYNCED, synced_at: null });
    await show();
    expect(panelText()).toContain("Version 2 is in GakuNin RDM");
    expect(panelText()).not.toContain("Last sent");
    await settle();
  });

  it.each([
    ["queued", QUEUED],
    ["sending", SENDING],
    ["failed", { ...FAILED, synced_version: 1, synced_at: SYNCED.synced_at }],
  ])("%s: no last-sent line", async (_name, s) => {
    get.mockResolvedValue(s);
    await show();
    expect(panelText()).not.toContain("Last sent");
  });
});
