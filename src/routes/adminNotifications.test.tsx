import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, useLocation } from "react-router-dom";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";
import App from "@/App";
import { notificationsApi } from "@/api/notificationsApi";
import { useLocaleStore } from "@/i18n";
import { useAuthStore } from "@/store/authStore";
import { useQuotaStore } from "@/store/quotaStore";
import * as serverSync from "@/store/serverSync";
import { useToastStore } from "@/store/toastStore";

/**
 * The server gives Admin no notifications (403 on every request), so the app
 * offers Admin none: no menu item, no page, and nothing asked for, not on
 * signing in, not each minute, not on coming back to the tab. Everyone else
 * has all of it as before.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const OTHERS = ["researcher", "committee", "chief"] as const;
let host: HTMLDivElement;
let root: Root;
let pathname = "";
let list: MockInstance<typeof notificationsApi.list>;

const Where = () => {
  pathname = useLocation().pathname;
  return null;
};
const signIn = (role: string | null, id = `u-${role}`) =>
  useAuthStore.setState({
    userId: role && id,
    user: role && {
      user_id: id,
      role,
      name: "Aran",
      surname: "Chai",
      email: "a@example.org",
    },
  } as never);
const open = (at = "/") =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <MemoryRouter initialEntries={[at]}>
          <App />
          <Where />
        </MemoryRouter>
      </HelmetProvider>,
    ),
  );
const link = () => document.querySelector('a[href="/notifications"]');
const comeBack = () =>
  act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
const minutes = (n: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(n * 60_000);
  });

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  useLocaleStore.setState({ locale: "en" });
  useToastStore.setState({ toasts: [] });
  useQuotaStore.setState({ quota: null, refresh: async () => undefined });
  vi.spyOn(serverSync, "loadAccountData").mockResolvedValue(undefined);
  list = vi
    .spyOn(notificationsApi, "list")
    .mockResolvedValue({ notifications: [], unreadCount: 0 });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  signIn(null);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Admin and notifications", () => {
  it("has no menu item for them; the rest of the menu is as before", async () => {
    signIn("admin");
    await open();
    expect(link()).toBeNull();
    const menu = [...document.querySelectorAll("nav a, aside a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(menu).toEqual(expect.arrayContaining(["/", "/settings", "/help"]));
  });

  it("opening their address goes to the start page, and asks for nothing", async () => {
    signIn("admin");
    await open("/notifications");
    await vi.waitFor(() => expect(pathname).toBe("/"));
    expect(document.body.textContent).toContain("Admin");
    expect(document.body.textContent).not.toContain("connection");
    expect(list).not.toHaveBeenCalled();
  });

  it("asks for nothing on signing in, each minute, or on coming back to the tab", async () => {
    signIn("admin");
    await open();
    await minutes(3);
    await comeBack();
    expect(list).not.toHaveBeenCalled();
    // Their own account is still read.
    expect(serverSync.loadAccountData).toHaveBeenCalledOnce();
  });

  it("taking over from a researcher stops their asking", async () => {
    signIn("researcher");
    await open();
    expect(list).toHaveBeenCalled();
    act(() => signIn("admin"));
    list.mockClear();
    await minutes(2);
    await comeBack();
    expect(list).not.toHaveBeenCalled();
  });
  it("a role changed to admin on the same account stops it too", async () => {
    signIn("researcher", "same");
    await open();
    act(() => signIn("admin", "same"));
    list.mockClear();
    await minutes(2);
    await comeBack();
    expect(list).not.toHaveBeenCalled();
  });
});

describe("everyone else: as before", () => {
  for (const role of OTHERS) {
    it(`${role}: the menu item and the page`, async () => {
      signIn(role);
      await open("/notifications");
      expect(link()).not.toBeNull();
      await vi.waitFor(() =>
        expect(document.querySelector("h1")?.textContent).toBe("Notifications"),
      );
      expect(pathname).toBe("/notifications");
    });
    it(`${role}: asked for on signing in, each minute, and on coming back to the tab`, async () => {
      signIn(role);
      await open("/settings");
      expect(list).toHaveBeenCalledTimes(1);
      await minutes(2);
      expect(list).toHaveBeenCalledTimes(3);
      await comeBack();
      expect(list).toHaveBeenCalledTimes(4);
    });
  }
});
