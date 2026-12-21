import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/http";
import { notificationsApi } from "@/api/notificationsApi";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { Toaster } from "@/components/ui/toast";
import { translate, useLocale, useLocaleStore } from "@/i18n";
import { MainLayout } from "@/layouts/MainLayout";
import AppRoutes from "@/routes/AppRoutes";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";
import { useQuotaStore } from "@/store/quotaStore";
import * as serverSync from "@/store/serverSync";
import { useToastStore } from "@/store/toastStore";
import type { Notification } from "@/types/notification";
import { Notifications } from "./Notifications";
import before_ from "./appFrameEnglish.fixture.json";

/**
 * Notifications, and the app's frame: the failure to load a person's data,
 * a page still loading, a page that doesn't exist, the admin's start page.
 *
 * In English every word is as before (appFrameEnglish.fixture.json, recorded
 * from the code before this change); in Thai every word of ours is Thai, in
 * the same places. The one change to the English, agreed on: a failure the
 * app knows by its code is told in the app's words for it (`errorText`).
 *
 * A notification's title and message are the server's, shown as they come:
 * it writes them in Thai, so they are Thai in English too (a limitation).
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
/** A page whose code never arrives. */
vi.mock("@/pages/settings", () => new Promise(() => {}));

const RECORD = process.env.WRITE_APP_FRAME_FIXTURE === "1";
const before = before_ as Record<string, string[]>;
const LOCALES = ["en", "th"] as const;

let host: HTMLDivElement;
let root: Root;

const dialog = () => document.body.querySelector('[role="dialog"]');
const seen = () => {
  const out: string[] = [];
  const walk = (el: Element) => {
    for (const a of ["aria-label", "title", "placeholder", "alt"]) {
      const v = el.getAttribute(a);
      if (v) out.push(`${a}:${v}`);
    }
    let run = "";
    const flush = () => {
      const t = run.replace(/\s+/g, " ").trim();
      // The copyright's year is this year's.
      if (t) out.push(`text:${t.replace(/© \d{4}/, "©")}`);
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

/** The server's words, the person's, and names. Nothing of the app's. */
const DATA = [
  "Reef plan",
  "Coral counts missing.",
  "The disk is full.",
  "Aran Chai",
  "Aran",
  "aran@example.org",
  "The page itself",
  "Thai DMP",
  "DMP-Researcher",
  "MIT License",
];
/** English left once those words and acronyms (AI, DMP) are out. */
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
  return make();
};
const tree = (make: () => React.ReactElement, at: string) => (
  <HelmetProvider>
    <MemoryRouter initialEntries={[at]}>
      <Shell make={make} />
    </MemoryRouter>
  </HelmetProvider>
);
const show = (make: () => React.ReactElement, at = "/") =>
  act(async () => root.render(tree(make, at)));
const showPage = () =>
  show(() => (
    <ConfirmProvider>
      <Notifications />
      <Toaster />
    </ConfirmProvider>
  ));
const showFrame = () =>
  show(() => (
    <MainLayout>
      <p>The page itself</p>
    </MainLayout>
  ));
const click = (el: Element | null | undefined) =>
  act(async () => {
    (el as HTMLElement).click();
  });
/** The page's own buttons: mark all read, clear all, then one per item. */
const buttons = (within: ParentNode = host) => [
  ...within.querySelectorAll("button"),
];
const markAll = () => click(buttons()[0]);
const clearAll = () => click(buttons()[1]);
const dismissFirst = () => click(host.querySelectorAll("li button")[1]);
const confirmWith = (word: string) =>
  click(buttons(dialog()!).find((b) => b.textContent?.trim() === word));

const DAY = 24 * 60 * 60 * 1000;
const note = (id: string, over: object = {}) =>
  ({
    notification_id: id,
    user_id: "u1",
    type: "dmp_approved",
    title: `แผน "Reef plan" ได้รับอนุมัติ (${id})`,
    // n2 is newer than n1; both a set time ago, whenever this runs.
    created_at: new Date(Date.now() - (9 - Number(id.slice(1))) * DAY),
    ...over,
  }) as unknown as Notification;
const READ = { read_at: new Date(2026, 2, 9) };

/** What the server holds: each request below changes or lists it. */
let held: Notification[];
const signIn = (role: string) =>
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

const FULL = () =>
  new ApiError({
    status: 507,
    code: "storage_full",
    message: "The disk is full.",
  });
/** Known by its code; the words it came with aren't the app's own. */
const OFFLINE = () =>
  new ApiError({
    status: 0,
    code: "network",
    message: "The connection dropped. Check your connection and try again.",
  });

/** The four requests whose failure is told in a notice. */
const FAILURES: Record<
  string,
  { title: string; reach: (err: unknown) => Promise<unknown> }
> = {
  "marking all read": {
    title: "Couldn't mark them read",
    reach: async (err) => {
      held = [note("n1")];
      vi.mocked(notificationsApi.markAllRead).mockRejectedValue(err);
      await showPage();
      await markAll();
    },
  },
  "deleting one": {
    title: "Couldn't delete it",
    reach: async (err) => {
      held = [note("n1")];
      vi.mocked(notificationsApi.remove).mockRejectedValue(err);
      await showPage();
      await dismissFirst();
    },
  },
  "clearing all": {
    title: "Couldn't clear them",
    reach: async (err) => {
      held = [note("n1")];
      vi.mocked(notificationsApi.removeAll).mockRejectedValue(err);
      await showPage();
      await clearAll();
      // The confirming button is the last one before the close button.
      await click(
        buttons(dialog()!).find((b) =>
          ["Clear all", "ล้างทั้งหมด"].includes(b.textContent?.trim() ?? ""),
        ),
      );
    },
  },
  "loading the person's data": {
    title: "Couldn't load your data",
    reach: async (err) => {
      vi.mocked(serverSync.loadAccountData).mockRejectedValue(err);
      await showFrame();
    },
  },
};

const states: Record<string, () => Promise<unknown>> = {
  "notifications, loading": async () => {
    vi.mocked(notificationsApi.list).mockReturnValue(new Promise(() => {}));
    await showPage();
  },
  "notifications, couldn't load": async () => {
    vi.mocked(notificationsApi.list).mockRejectedValue(FULL());
    await showPage();
  },
  "notifications, none": showPage,
  "notifications, one, read": async () => {
    held = [note("n1", READ)];
    await showPage();
  },
  "notifications, two, read": async () => {
    held = [note("n1", READ), note("n2", READ)];
    await showPage();
  },
  "notifications, one of two unread": async () => {
    held = [
      note("n1", READ),
      note("n2", { type: "dmp_returned", message: "Coral counts missing." }),
    ];
    await showPage();
  },
  "clearing them": async () => {
    held = [note("n1")];
    await showPage();
    await clearAll();
  },
  "the frame, its data loaded": showFrame,
  ...Object.fromEntries(
    Object.entries(FAILURES).map(([name, { reach }]) => [
      `${name} failed: the server's own reason`,
      () => reach(FULL()),
    ]),
  ),
  ...Object.fromEntries(
    Object.entries(FAILURES).map(([name, { reach }]) => [
      `${name} failed: with no reason given`,
      () => reach("no reason"),
    ]),
  ),
  "a page still loading": () => show(() => <AppRoutes />, "/settings"),
  "a page that doesn't exist": () => show(() => <AppRoutes />, "/nowhere"),
  "the admin's start page": () => {
    signIn("admin");
    return show(() => <AppRoutes />);
  },
};

beforeEach(() => {
  held = [];
  document.title = "";
  vi.spyOn(notificationsApi, "list").mockImplementation(async () => ({
    notifications: held,
    unreadCount: held.filter((n) => !n.read_at).length,
  }));
  vi.spyOn(notificationsApi, "markRead").mockImplementation((async (
    id: string,
  ) => {
    held = held.map((n) => (n.notification_id === id ? { ...n, ...READ } : n));
  }) as never);
  vi.spyOn(notificationsApi, "markAllRead").mockImplementation((async () => {
    held = held.map((n) => ({ ...n, ...READ }));
  }) as never);
  vi.spyOn(notificationsApi, "remove").mockImplementation((async (
    id: string,
  ) => {
    held = held.filter((n) => n.notification_id !== id);
  }) as never);
  vi.spyOn(notificationsApi, "removeAll").mockImplementation((async () => {
    held = [];
  }) as never);
  vi.spyOn(serverSync, "loadAccountData").mockResolvedValue(undefined);
  useNotificationStore.setState({
    notifications: [],
    unread: 0,
    status: "idle",
  });
  useQuotaStore.setState({ quota: null, refresh: async () => undefined });
  useToastStore.setState({ toasts: [] });
  signIn("researcher");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useAuthStore.setState({ userId: null, user: null } as never);
  vi.restoreAllMocks();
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
      path.join(__dirname, "appFrameEnglish.fixture.json"),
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
      });
  },
);

describe.skipIf(RECORD)("the language changed while it shows", () => {
  // A dialog already open keeps its words (an accepted limitation).
  for (const state of Object.keys(states).filter((s) => s !== "clearing them"))
    it(`${state}: to Thai and back`, async () => {
      await states[state]();
      speak("th");
      await act(async () => undefined);
      expect(notThai(seen())).toEqual([]);
      speak("en");
      await act(async () => undefined);
      expect(seen()).toEqual(before[state]);
    });
});

describe("why it failed", () => {
  for (const locale of LOCALES)
    for (const [name, { title, reach }] of Object.entries(FAILURES)) {
      const notice = () => {
        const [t] = useToastStore.getState().toasts;
        expect(useToastStore.getState().toasts).toHaveLength(1);
        expect(t.variant).toBe("destructive");
        return page();
      };

      it(`${name}, in ${locale}: one the app knows, in the app's words`, async () => {
        speak(locale);
        await reach(OFFLINE());
        expect(notice()).toContain(`text:${translate("error.network")}`);
        expect(page()).not.toContain("The connection dropped");
        if (locale === "en") expect(page()).toContain(`text:${title}`);
        else expect(notThai(seen())).toEqual([]);
      });

      it(`${name}, in ${locale}: one it doesn't, as the server says it`, async () => {
        speak(locale);
        await reach(FULL());
        expect(notice()).toContain("text:The disk is full.");
      });
    }

  it.each(LOCALES)(
    "in %s: trying again loads the data again",
    async (locale) => {
      speak(locale);
      await FAILURES["loading the person's data"].reach(FULL());
      expect(serverSync.loadAccountData).toHaveBeenCalledTimes(1);
      const again = locale === "en" ? "Try again" : "ลองอีกครั้ง";
      await click(
        buttons(document.body).find((b) => b.textContent?.trim() === again),
      );
      expect(serverSync.loadAccountData).toHaveBeenCalledTimes(2);
    },
  );
});

describe("clearing all notifications", () => {
  const WORDS = {
    en: { keep: "Keep", clear: "Clear all" },
    th: { keep: "เก็บไว้", clear: "ล้างทั้งหมด" },
  };
  for (const locale of LOCALES) {
    it(`in ${locale}: Keep closes the dialog and leaves them`, async () => {
      speak(locale);
      held = [note("n1"), note("n2", READ)];
      await showPage();
      await clearAll();
      await confirmWith(WORDS[locale].keep);
      expect(dialog()).toBeNull();
      expect(notificationsApi.removeAll).not.toHaveBeenCalled();
      expect(host.querySelectorAll("li")).toHaveLength(2);
      expect(useNotificationStore.getState().unread).toBe(1);
    });

    it(`in ${locale}: confirming deletes them, and none are unread`, async () => {
      speak(locale);
      held = [note("n1"), note("n2", READ)];
      await showPage();
      await clearAll();
      await confirmWith(WORDS[locale].clear);
      expect(dialog()).toBeNull();
      expect(notificationsApi.removeAll).toHaveBeenCalledTimes(1);
      expect(host.querySelectorAll("li")).toHaveLength(0);
      expect(useNotificationStore.getState()).toMatchObject({
        notifications: [],
        unread: 0,
      });
      expect(useToastStore.getState().toasts).toEqual([]);
    });
  }
});

describe("the page's title", () => {
  it("in English as before, in Thai, and it follows the language", async () => {
    await showPage();
    await vi.waitFor(() =>
      expect(document.title).toBe("Notifications | DMP-Researcher"),
    );
    speak("th");
    await vi.waitFor(() =>
      expect(document.title).toBe("การแจ้งเตือน | DMP-Researcher"),
    );
  });
});

describe("reading and deleting them", () => {
  for (const locale of LOCALES) {
    it(`in ${locale}: marking all read leaves none unread`, async () => {
      speak(locale);
      held = [note("n1"), note("n2")];
      await showPage();
      expect(host.querySelectorAll("li [aria-label].bg-primary")).toHaveLength(
        2,
      );
      await markAll();
      expect(notificationsApi.markAllRead).toHaveBeenCalledTimes(1);
      expect(host.querySelectorAll("li [aria-label].bg-primary")).toHaveLength(
        0,
      );
      expect(useNotificationStore.getState().unread).toBe(0);
      expect(buttons()[0].disabled).toBe(true);
    });

    it(`in ${locale}: deleting one deletes that one`, async () => {
      speak(locale);
      held = [note("n1"), note("n2")];
      await showPage();
      // Newest first.
      await dismissFirst();
      expect(vi.mocked(notificationsApi.remove).mock.calls).toEqual([["n2"]]);
      expect(host.querySelectorAll("li")).toHaveLength(1);
      expect(page()).toContain("(n1)");
    });

    it(`in ${locale}: the server's own title is shown as it came`, async () => {
      speak(locale);
      held = [note("n1", { message: "Coral counts missing." })];
      await showPage();
      expect(page()).toContain('text:แผน "Reef plan" ได้รับอนุมัติ (n1)');
      expect(page()).toContain("text:Coral counts missing.");
    });
  }
});
