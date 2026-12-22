import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { notificationsApi } from "@/api/notificationsApi";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { useLocale, useLocaleStore } from "@/i18n";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";
import type { Notification } from "@/types/notification";
import { Notifications } from "./Notifications";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let held: Notification[];

const HOUR = 60 * 60 * 1000;
const note = (id: string, type: string, over: object = {}) =>
  ({
    notification_id: id,
    user_id: "u1",
    type,
    title: `server title ${id}`,
    created_at: new Date(Date.now() - Number(id.slice(1)) * HOUR),
    ...over,
  }) as unknown as Notification;

const rdmFailed = () =>
  note("n1", "rdm_sync_failed", {
    title: 'ส่งแผน "Reef plan" ไป GakuNin RDM ไม่สำเร็จ',
    message: "GRDM 503: Service Unavailable",
    link: "/dmps/plan-7",
    dmp_id: "plan-7",
  });

const WhereNow = () => <output data-path={useLocation().pathname} />;
const Shell = () => {
  useLocale();
  return (
    <ConfirmProvider>
      <Notifications />
      <WhereNow />
    </ConfirmProvider>
  );
};
const showPage = () =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/notifications"]}>
          <Shell />
        </MemoryRouter>
      </HelmetProvider>,
    ),
  );
const speak = (locale: "en" | "th") =>
  act(() => useLocaleStore.getState().setLocale(locale));
const items = () => [...host.querySelectorAll("li")];
const path = () => host.querySelector("output")?.getAttribute("data-path");

beforeEach(() => {
  held = [];
  vi.spyOn(notificationsApi, "list").mockImplementation(async () => ({
    notifications: held,
    unreadCount: held.filter((n) => !n.read_at).length,
  }));
  vi.spyOn(notificationsApi, "markRead").mockResolvedValue(undefined);
  useNotificationStore.setState({
    notifications: [],
    unread: 0,
    status: "idle",
  });
  useAuthStore.setState({
    userId: "u1",
    user: {
      user_id: "u1",
      name: "Aran",
      surname: "Chai",
      email: "aran@example.org",
      role: "researcher",
      account_type: "institutional",
    },
  } as never);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  useLocaleStore.getState().setLocale("en");
});

describe("a notification of a kind the app doesn't know", () => {
  it("is listed with the server's words, and every other one still is", async () => {
    held = [
      note("n1", "dmp_approved"),
      note("n2", "something_new_from_the_server", { message: "Its words." }),
      note("n3", "tasks_generated"),
    ];
    await speak("en");
    await showPage();

    expect(items()).toHaveLength(3);
    expect(host.textContent).toContain("server title n1");
    expect(host.textContent).toContain("server title n2");
    expect(host.textContent).toContain("Its words.");
    expect(host.textContent).toContain("server title n3");
    for (const item of items())
      expect(item.querySelector("span svg")).not.toBeNull();
  });

  it("can still be opened and dismissed", async () => {
    vi.spyOn(notificationsApi, "remove").mockResolvedValue(undefined);
    held = [
      note("n2", "something_new_from_the_server", { project_id: "proj-1" }),
    ];
    await speak("en");
    await showPage();

    await act(async () => {
      host.querySelector<HTMLButtonElement>("li button")!.click();
    });
    expect(path()).toBe("/projects/proj-1");

    await act(async () => {
      host
        .querySelector<HTMLButtonElement>(
          'li button[aria-label="Dismiss server title n2"]',
        )!
        .click();
    });
    expect(notificationsApi.remove).toHaveBeenCalledWith("n2");
  });
});

describe("a plan that couldn't be sent to GakuNin RDM", () => {
  it.each([
    ["en", "Couldn't send a plan to GakuNin RDM"],
    ["th", "ส่งแผนไป GakuNin RDM ไม่สำเร็จ"],
  ] as const)(
    "is titled in the app's own words (%s), with the server's error as its detail",
    async (locale, title) => {
      held = [rdmFailed()];
      await speak(locale);
      await showPage();

      const item = items()[0];
      expect(item.querySelector("p")?.textContent).toBe(title);
      expect(item.textContent).toContain("GRDM 503: Service Unavailable");
      expect(item.textContent).not.toContain('ส่งแผน "Reef plan"');
    },
  );

  it("is dismissed by the title it shows", async () => {
    held = [rdmFailed()];
    await speak("en");
    await showPage();

    expect(
      host.querySelector(
        `li button[aria-label="Dismiss Couldn't send a plan to GakuNin RDM"]`,
      ),
    ).not.toBeNull();
  });

  it("has an icon of its own", async () => {
    held = [rdmFailed(), note("n2", "something_new_from_the_server")];
    await speak("en");
    await showPage();

    const [rdm, unknown] = items().map(
      (item) => item.querySelector("span svg")?.innerHTML ?? "",
    );
    expect(rdm).not.toBe(unknown);
  });

  it("opens the plan's status page, where its RDM status is", async () => {
    held = [rdmFailed()];
    await speak("en");
    await showPage();

    await act(async () => {
      host.querySelector<HTMLButtonElement>("li button")!.click();
    });
    expect(path()).toBe("/dmp/plan-7/status");
  });
});
