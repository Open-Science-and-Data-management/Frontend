import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authApi } from "@/api/authApi";
import { ApiError } from "@/api/http";
import { ThemeProvider } from "@/components/ui/ThemeProvider";
import { messages, translate, useLocaleStore, type MessageKey } from "@/i18n";
import { userProfileSchema } from "@/schemas/user";
import { useAuthStore } from "@/store/authStore";
import { useProjectStore } from "@/store/projectStore";
import { useToastStore } from "@/store/toastStore";
import { Settings } from "./Settings";

/**
 * Settings localization: the page reads in the chosen language and follows
 * a change of it; in English every word is exactly as before. The profile's
 * checks and notices are messages. What is saved, and the theme's values,
 * don't change.
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

const THAI = /[\u0E00-\u0E7F]/;
const person = {
  user_id: "u1",
  role: "researcher",
  name: "Aran",
  surname: "Chai",
  email: "aran@example.org",
} as never;

let host: HTMLDivElement;
let root: Root;
const $ = (selector: string) =>
  host.querySelector(selector) as HTMLElement | null;
const text = (selector: string) => $(selector)?.textContent ?? null;
const all = (selector: string) =>
  [...host.querySelectorAll(selector)].map((e) => e.textContent);
const attr = (selector: string, name: string) =>
  $(selector)?.getAttribute(name) ?? null;
const setLocale = (locale: "th" | "en") =>
  act(() => useLocaleStore.getState().setLocale(locale));
const buttons = () => all("button");
const press = (index: number) =>
  act(async () =>
    (host.querySelectorAll("button")[index] as HTMLElement).click(),
  );
const edit = () =>
  act(async () =>
    (host.querySelector('form button[type="button"]') as HTMLElement).click(),
  );
const save = () =>
  act(async () => {
    $("form")!.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
  });
const type = (id: string, value: string) =>
  act(() => {
    const el = $(`#${id}`) as HTMLInputElement;
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
const fieldError = (id: string) =>
  $(`#${id}`)?.parentElement?.querySelector("p.text-destructive")
    ?.textContent ?? null;

type Seen = [string, () => string | null, string];
const pageWords: Seen[] = [
  ["heading", () => text("h1"), "Settings"],
  [
    "sections",
    () => all("h2").join(" | "),
    "Profile | Appearance | Notifications",
  ],
  ["edit", () => buttons()[0], "Edit profile"],
  [
    "profile labels",
    () => all("form .grid p.font-medium").join(" | "),
    "Title | Name | Surname | Email",
  ],
  [
    "title not set",
    () => all("form .grid p.text-muted-foreground")[0],
    "Not set",
  ],
  ["theme", () => all("section p.font-medium")[0], "Theme"],
  [
    "theme note",
    () => all("section p.text-xs")[0],
    "Choose how DMP-Researcher looks on this device.",
  ],
  ["theme box", () => attr("select", "aria-label"), "Theme"],
  ["themes", () => all("select option").join(" | "), "Light | Dark | System"],
  [
    "email notices",
    () => all("section p.text-sm")[1],
    "Email me when a committee makes a decision",
  ],
  [
    "email notices note",
    () => all("section p.text-xs")[1],
    "Not available yet. Decisions show up here in Notifications.",
  ],
  [
    "email switch",
    () =>
      attr(
        '[role="switch"], button[aria-label^="Email"], [aria-label*="otif"]',
        "aria-label",
      ),
    "Email notifications (not available yet)",
  ],
];
const editWords: Seen[] = [
  [
    "field labels",
    () => all("form label").join(" | "),
    "Title | Name | Surname | Email",
  ],
  ["save", () => text('form button[type="submit"]'), "Save changes"],
  ["cancel", () => all("form button")[1], "Cancel"],
];

const englishAsBefore = (words: Seen[]) => {
  for (const [where, read, english] of words)
    expect([where, read()]).toEqual([where, english]);
};
const thaiNow = (words: Seen[]) => {
  for (const [where, read, english] of words) {
    const now = read();
    expect([where, now && THAI.test(now)]).toEqual([where, true]);
    expect([where, now]).not.toEqual([where, english]);
  }
};

beforeEach(async () => {
  localStorage.clear();
  useToastStore.setState({ toasts: [] });
  useAuthStore.setState({ userId: "u1", user: person });
  useProjectStore.setState({ users: [person] });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useAuthStore.setState({ userId: null, user: null });
  useLocaleStore.setState({ locale: "en" });
  vi.restoreAllMocks();
});

const render = () =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <ThemeProvider>
          <Settings />
        </ThemeProvider>
      </HelmetProvider>,
    ),
  );

describe("the settings page", () => {
  it("English: every word as before, and the tab title", async () => {
    await render();
    englishAsBefore(pageWords);
    await edit();
    englishAsBefore(editWords);
    await vi.waitFor(() =>
      expect(document.title).toBe("Settings | DMP-Researcher"),
    );
  });

  it("Thai: every word in Thai, and the tab title", async () => {
    useLocaleStore.setState({ locale: "th" });
    await render();
    thaiNow(pageWords);
    await edit();
    thaiNow(editWords);
    await vi.waitFor(() => expect(document.title).toMatch(THAI));
  });

  it("follows a change of language while it shows", async () => {
    await render();
    setLocale("th");
    thaiNow(pageWords);
    setLocale("en");
    englishAsBefore(pageWords);
  });

  it("themes: the same values in every language", async () => {
    useLocaleStore.setState({ locale: "th" });
    await render();
    for (const option of host.querySelectorAll("select option"))
      expect(option.textContent).toMatch(THAI);
    expect(
      [...host.querySelectorAll("select option")].map(
        (o) => (o as HTMLOptionElement).value,
      ),
    ).toEqual(["light", "dark", "system"]);
  });
});

describe("saving the profile", () => {
  it("the checks: English as before, Thai in Thai, following the language", async () => {
    const update = vi.spyOn(authApi, "updateMe");
    await render();
    await edit();
    await type("settings-name", " ");
    await type("settings-surname", "");
    await type("settings-email", "nope");
    await save();
    expect(update).not.toHaveBeenCalled();
    const shown = () => [
      fieldError("settings-name"),
      fieldError("settings-surname"),
      fieldError("settings-email"),
    ];
    expect(shown()).toEqual([
      "Name is required",
      "Surname is required",
      "Enter a valid email address",
    ]);
    setLocale("th");
    for (const now of shown()) expect(now).toMatch(THAI);
  });

  it("email already used: English as before, Thai in Thai", async () => {
    vi.spyOn(authApi, "updateMe").mockRejectedValueOnce(
      new ApiError({ status: 409, code: "email_taken", message: "taken" }),
    );
    await render();
    await edit();
    await save();
    expect(fieldError("settings-email")).toBe(
      "Another account already uses this email.",
    );
    setLocale("th");
    expect(fieldError("settings-email")).toMatch(THAI);
  });

  it("not saved: a message title, the server's reason as it gave it", async () => {
    vi.spyOn(authApi, "updateMe").mockRejectedValueOnce(
      new ApiError({
        status: 500,
        code: "internal",
        message: "The server broke.",
      }),
    );
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    await render();
    await edit();
    await save();
    expect(toast).toHaveBeenCalledOnce();
    expect(toast.mock.calls[0][0]).toEqual({
      title: { key: "settings.profileNotSaved" },
      description: "The server broke.",
      variant: "destructive",
    });
    expect(useToastStore.getState().toasts[0].title).toBe("Profile not saved");
  });

  it("not saved, the connection failing: the app's own message for it", async () => {
    vi.spyOn(authApi, "updateMe").mockRejectedValueOnce(
      new ApiError({ status: 0, code: "network", message: "dropped" }),
    );
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    await render();
    await edit();
    await save();
    expect(toast.mock.calls[0][0].description).toEqual({
      key: "error.network",
    });
  });

  it("not saved, by something that isn't an error: no reason under it, as before", async () => {
    vi.spyOn(authApi, "updateMe").mockRejectedValueOnce("boom");
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    await render();
    await edit();
    await save();
    expect(toast.mock.calls[0][0].description).toBeUndefined();
  });

  it("saved: a message, the same English as before", async () => {
    vi.spyOn(authApi, "updateMe").mockResolvedValueOnce(person);
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    await render();
    await edit();
    await save();
    expect(toast.mock.calls).toEqual([
      [{ title: { key: "settings.profileSaved" } }],
    ]);
    expect(useToastStore.getState().toasts[0].title).toBe("Profile saved");
  });

  it("cancel still leaves editing", async () => {
    await render();
    await edit();
    await press(1);
    expect($('form button[type="submit"]')).toBeNull();
  });
});

describe("the profile checks (schema)", () => {
  const issues = (patch: Record<string, unknown>) => {
    const r = userProfileSchema.safeParse({
      title: "",
      name: "Aran",
      surname: "Chai",
      email: "a@b.org",
      ...patch,
    });
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };
  it.each([
    [{ name: " " }, "Name is required"],
    [{ surname: "" }, "Surname is required"],
    [{ email: "nope" }, "Enter a valid email address"],
  ])(
    "%o: a message key, the same English as before, Thai in Thai",
    (patch, english) => {
      const [key] = issues(patch);
      expect(Object.prototype.hasOwnProperty.call(messages, key)).toBe(true);
      expect(translate(key as MessageKey)).toBe(english);
      useLocaleStore.setState({ locale: "th" });
      expect(translate(key as MessageKey)).toMatch(THAI);
    },
  );
});
