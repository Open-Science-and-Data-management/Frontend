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
import { setSessionUserId } from "@/config/current-user";
import { useLocale, useLocaleStore } from "@/i18n";
import type { RdmSync } from "@/schemas/rdm";
import { useAuthStore } from "@/store/authStore";
import { RDM_POLL_MS, RdmSyncPanel } from "./RdmSyncPanel";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const get = vi.mocked(getRdmSync);
const send = vi.mocked(requestRdmSync);

let host: HTMLDivElement;
let root: Root;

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
const NOT_QUEUED = sync({ status: "not_queued", version_number: null });
const SYNCED = sync({
  status: "synced",
  version_number: 2,
  synced_version: 2,
  attempts: 1,
  rdm_url: "https://rdm.example/abcde/",
  synced_at: "2026-12-15T08:00:00.000Z",
});
const FAILED = sync({
  status: "failed",
  attempts: 6,
  last_error: "GRDM 503: Service Unavailable",
});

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
  act(async () => root.render(<Shell dmpId={dmpId} />));
const settle = () => act(async () => {});
const speak = (locale: "en" | "th") =>
  act(() => useLocaleStore.getState().setLocale(locale));
const panel = () => host.querySelector("section");
const text = () => panel()?.textContent ?? "";
const button = () =>
  host.querySelector<HTMLButtonElement>('button[data-rdm-action="send"]');
const link = () => host.querySelector<HTMLAnchorElement>("a");
const status = () => panel()?.getAttribute("data-rdm-status");
const click = (el: HTMLElement | null) =>
  act(async () => {
    el!.click();
  });
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => {
  get.mockReset();
  send.mockReset();
  setSessionUserId("u1");
  signInAs("researcher");
  useLocaleStore.getState().setLocale("en");
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("what it shows for each status", () => {
  it("a plan never queued: nothing to send yet, and no button", async () => {
    get.mockResolvedValue(NOT_QUEUED);
    await show();
    expect(status()).toBe("not_queued");
    expect(text()).toContain("Nothing to send yet");
    expect(button()).toBeNull();
    expect(link()).toBeNull();
  });

  it("asks for the plan's own status", async () => {
    get.mockResolvedValue(NOT_QUEUED);
    await show("plan-9");
    expect(get).toHaveBeenCalledWith("plan-9");
  });

  it("queued, not tried yet: waiting to send its version", async () => {
    get.mockResolvedValue(sync({ status: "queued", version_number: 3 }));
    await show();
    expect(text()).toContain("Waiting to send version 3");
    expect(text()).not.toContain("Tried");
  });

  it("queued after failing: how many tries, when the next is, and what went wrong", async () => {
    get.mockResolvedValue(
      sync({
        status: "queued",
        attempts: 2,
        next_attempt_at: new Date(Date.now() + 5 * 60_000).toISOString(),
        last_error: "GRDM 503: Service Unavailable",
      }),
    );
    await show();
    expect(text()).toContain("Tried 2 of 6 times");
    expect(text()).toContain("in 5 minutes");
    expect(text()).toContain("GRDM 503: Service Unavailable");
    expect(button()).toBeNull();
  });

  it("queued with a time set but no try yet: no retry count", async () => {
    get.mockResolvedValue(
      sync({
        status: "queued",
        attempts: 0,
        next_attempt_at: new Date(Date.now() + 60_000).toISOString(),
      }),
    );
    await show();
    expect(text()).not.toContain("Tried");
  });

  it("queued with sending switched on: no note that it's off", async () => {
    get.mockResolvedValue(sync({ status: "queued", worker_enabled: true }));
    await show();
    expect(text()).not.toContain("switched off");
  });

  it("sending: sending its version", async () => {
    get.mockResolvedValue(sync({ status: "sending", version_number: 4 }));
    await show();
    expect(text()).toContain("Sending version 4");
  });

  it("synced: the version sent, when, and a link that opens RDM in a new tab", async () => {
    get.mockResolvedValue(SYNCED);
    await show();
    expect(text()).toContain("Version 2 is in GakuNin RDM");
    expect(text()).toContain("15 Dec 2026");
    expect(link()?.getAttribute("href")).toBe("https://rdm.example/abcde/");
    expect(link()?.getAttribute("target")).toBe("_blank");
    expect(link()?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link()?.textContent).toBe("Open in GakuNin RDM");
    expect(button()).toBeNull();
  });

  it("synced without a link: no link", async () => {
    get.mockResolvedValue({ ...SYNCED, rdm_url: null });
    await show();
    expect(link()).toBeNull();
  });

  it("synced with a newer version in force: says it waits to be sent", async () => {
    get.mockResolvedValue({ ...SYNCED, version_number: 3 });
    await show();
    expect(text()).toContain("Version 3 is newer and waits to be sent");
  });

  it("synced and up to date: says nothing is waiting", async () => {
    get.mockResolvedValue(SYNCED);
    await show();
    expect(text()).not.toContain("waits to be sent");
  });

  it("failed: says so plainly, with what the server reported as it is", async () => {
    get.mockResolvedValue(FAILED);
    await show();
    expect(text()).toContain("Couldn't send the plan to GakuNin RDM");
    expect(text()).toContain("GRDM 503: Service Unavailable");
    expect(button()?.textContent).toBe("Send again");
  });

  it.each(["queued", "sending"] as const)(
    "%s with sending switched off: says the plan waits in the queue",
    async (s) => {
      get.mockResolvedValue(sync({ status: s, worker_enabled: false }));
      await show();
      expect(text()).toContain("Sending to GakuNin RDM is switched off");
    },
  );

  it("synced with sending switched off: no queue note", async () => {
    get.mockResolvedValue({ ...SYNCED, worker_enabled: false });
    await show();
    expect(text()).not.toContain("switched off");
  });

  it.each([
    NOT_QUEUED,
    sync({
      status: "queued",
      synced_version: 1,
      rdm_url: "https://rdm.example/x",
    }),
    sync({
      status: "sending",
      synced_version: 1,
      rdm_url: "https://rdm.example/x",
    }),
    { ...FAILED, synced_version: 1, rdm_url: "https://rdm.example/x" },
  ])(
    "never says the plan was sent unless the server says synced ($status)",
    async (s) => {
      get.mockResolvedValue(s);
      await show();
      expect(text()).not.toContain("is in GakuNin RDM");
      expect(link()).toBeNull();
    },
  );

  it.each([
    [NOT_QUEUED, "ยังไม่มีอะไรจะส่ง"],
    [sync({ status: "queued", version_number: 3 }), "รอส่งเวอร์ชัน 3"],
    [sync({ status: "sending", version_number: 4 }), "กำลังส่งเวอร์ชัน 4"],
    [SYNCED, "เวอร์ชัน 2 อยู่ใน GakuNin RDM แล้ว"],
    [FAILED, "ส่งแผนไป GakuNin RDM ไม่สำเร็จ"],
    [sync({ worker_enabled: false }), "ระบบส่งไป GakuNin RDM ปิดอยู่"],
  ])("in Thai too ($status)", async (s, words) => {
    get.mockResolvedValue(s);
    await speak("th");
    await show();
    expect(text()).toContain(words);
  });

  it("couldn't check: says so, and checks again when asked", async () => {
    get.mockRejectedValueOnce(
      new ApiError({ status: 0, code: "network", message: "offline" }),
    );
    await show();
    expect(text()).toContain("Couldn't check GakuNin RDM");
    get.mockResolvedValue(SYNCED);
    await click(host.querySelector('button[data-rdm-action="reload"]'));
    expect(status()).toBe("synced");
  });
});

describe("who can send it again", () => {
  it.each(["researcher", "committee", "chief"])(
    "%s: the button",
    async (role) => {
      signInAs(role);
      get.mockResolvedValue(FAILED);
      await show();
      expect(button()).not.toBeNull();
    },
  );

  it("admin: no button at all, not one hidden", async () => {
    signInAs("admin");
    get.mockResolvedValue(FAILED);
    await show();
    expect(button()).toBeNull();
    expect(host.querySelectorAll("button")).toHaveLength(0);
  });

  it("sending again: asks the server, then follows the plan's new status", async () => {
    vi.useFakeTimers();
    get.mockResolvedValue(FAILED);
    await show();
    send.mockResolvedValue(sync({ status: "queued", version_number: 2 }));
    await click(button());
    expect(send).toHaveBeenCalledWith("p1");
    expect(text()).toContain("Waiting to send version 2");
    expect(button()).toBeNull();
    get.mockResolvedValue(SYNCED);
    await pass(RDM_POLL_MS);
    expect(status()).toBe("synced");
  });

  it("while it's asking: the button can't be pressed twice", async () => {
    get.mockResolvedValue(FAILED);
    await show();
    send.mockReturnValue(new Promise(() => {}));
    await click(button());
    expect(button()?.disabled).toBe(true);
    await click(button());
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("a plan not in force: nothing to send, not an error", async () => {
    get.mockResolvedValue(FAILED);
    await show();
    send.mockResolvedValue(NOTHING_TO_SEND);
    await click(button());
    expect(text()).toContain("Nothing to send yet");
    expect(text()).not.toContain("Couldn't");
  });

  it("refused as not the committee's plan: says they can't, and the button goes", async () => {
    signInAs("committee");
    get.mockResolvedValue(FAILED);
    await show();
    send.mockRejectedValue(
      new ApiError({ status: 403, code: "plan_not_reviewable", message: "x" }),
    );
    await click(button());
    expect(text()).toContain("You can't send this plan to GakuNin RDM");
    expect(button()).toBeNull();
  });

  it("refused for another reason: not taken as not being allowed", async () => {
    get.mockResolvedValue(FAILED);
    await show();
    send.mockRejectedValue(
      new ApiError({ status: 403, code: "permission_denied", message: "x" }),
    );
    await click(button());
    expect(text()).not.toContain("You can't send this plan");
    expect(text()).toContain("Couldn't ask for the plan to be sent again");
  });

  it("any other failure: says so, and the button stays", async () => {
    get.mockResolvedValue(FAILED);
    await show();
    send.mockRejectedValue(
      new ApiError({ status: 0, code: "network", message: "offline" }),
    );
    await click(button());
    expect(text()).toContain("Couldn't ask for the plan to be sent again");
    expect(button()).not.toBeNull();
    expect(button()?.disabled).toBe(false);
  });
});

describe("following a plan on its way", () => {
  it.each(["queued", "sending"] as const)(
    "%s: checks again every %s ms until it's synced, then stops",
    async (s) => {
      vi.useFakeTimers();
      get.mockResolvedValue(sync({ status: s }));
      await show();
      expect(get).toHaveBeenCalledTimes(1);
      await pass(RDM_POLL_MS - 1);
      expect(get).toHaveBeenCalledTimes(1);
      await pass(1);
      expect(get).toHaveBeenCalledTimes(2);
      get.mockResolvedValue(SYNCED);
      await pass(RDM_POLL_MS);
      expect(status()).toBe("synced");
      const calls = get.mock.calls.length;
      await pass(RDM_POLL_MS * 5);
      expect(get).toHaveBeenCalledTimes(calls);
    },
  );

  it("stops once it has failed", async () => {
    vi.useFakeTimers();
    get.mockResolvedValue(sync({ status: "sending" }));
    await show();
    get.mockResolvedValue(FAILED);
    await pass(RDM_POLL_MS);
    const calls = get.mock.calls.length;
    await pass(RDM_POLL_MS * 5);
    expect(get).toHaveBeenCalledTimes(calls);
  });

  it.each([NOT_QUEUED, SYNCED, FAILED])(
    "doesn't check again when it starts $status",
    async (s) => {
      vi.useFakeTimers();
      get.mockResolvedValue(s);
      await show();
      await pass(RDM_POLL_MS * 5);
      expect(get).toHaveBeenCalledTimes(1);
    },
  );

  it("checks every 10 to 15 seconds", () => {
    expect(RDM_POLL_MS).toBeGreaterThanOrEqual(10_000);
    expect(RDM_POLL_MS).toBeLessThanOrEqual(15_000);
  });

  it("stops when the page is left", async () => {
    vi.useFakeTimers();
    get.mockResolvedValue(sync({ status: "queued" }));
    await show();
    act(() => root.unmount());
    await pass(RDM_POLL_MS * 5);
    expect(get).toHaveBeenCalledTimes(1);
    root = createRoot(host);
  });

  it("keeps checking after a check that failed", async () => {
    vi.useFakeTimers();
    get.mockResolvedValue(sync({ status: "queued" }));
    await show();
    get.mockRejectedValueOnce(
      new ApiError({ status: 0, code: "network", message: "offline" }),
    );
    await pass(RDM_POLL_MS);
    get.mockResolvedValue(SYNCED);
    await pass(RDM_POLL_MS);
    expect(status()).toBe("synced");
  });
});

describe("answers that come too late", () => {
  it("for someone who has signed out since: never shown", async () => {
    let answer!: (s: RdmSync) => void;
    get.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await show();
    setSessionUserId("u2");
    await act(async () => answer(SYNCED));
    await settle();
    expect(status()).not.toBe("synced");
    expect(link()).toBeNull();
  });

  it("for a plan no longer on screen: never shown for the new one", async () => {
    let answer!: (s: RdmSync) => void;
    get.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await show("p1");
    get.mockResolvedValue({ ...NOT_QUEUED, dmp_id: "p2" });
    await show("p2");
    await act(async () => answer({ ...SYNCED, dmp_id: "p1" }));
    await settle();
    expect(status()).toBe("not_queued");
  });

  it("a send-again answered after the person signed out: never shown", async () => {
    get.mockResolvedValue(FAILED);
    await show();
    let answer!: (s: RdmSync) => void;
    send.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await click(button());
    setSessionUserId("u2");
    await act(async () =>
      answer(sync({ status: "queued", version_number: 9 })),
    );
    await settle();
    expect(text()).not.toContain("version 9");
  });
});
