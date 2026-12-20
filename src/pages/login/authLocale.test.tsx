import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authApi } from "@/api/authApi";
import { translate, useLocaleStore } from "@/i18n";
import { Login } from "@/pages/login/Login";
import { Register } from "@/pages/login/Register";
import { useAuthStore } from "@/store/authStore";
import { useToastStore } from "@/store/toastStore";

/**
 * Auth localization: the sign-in and sign-up pages read in the chosen
 * language and follow a change of it. In English every word is exactly as
 * before. What is sent on sign-up (the title's value) doesn't change.
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const THAI = /[\u0E00-\u0E7F]/;
let host: HTMLDivElement;
let root: Root;

const render = (page: React.ReactElement) =>
  act(() =>
    root.render(
      <HelmetProvider>
        <MemoryRouter>{page}</MemoryRouter>
      </HelmetProvider>,
    ),
  );
const setLocale = (locale: "th" | "en") =>
  act(() => useLocaleStore.getState().setLocale(locale));
const $ = (selector: string) =>
  host.querySelector(selector) as HTMLElement | null;
const text = (selector: string) => $(selector)?.textContent ?? null;
const all = (selector: string) =>
  [...host.querySelectorAll(selector)].map((e) => e.textContent);
const label = (id: string) => text(`label[for="${id}"]`);
const attr = (selector: string, name: string) =>
  $(selector)?.getAttribute(name) ?? null;
const submit = () =>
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
const choose = (id: string, value: string) =>
  act(() => {
    const el = $(`#${id}`) as HTMLSelectElement;
    Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      "value",
    )!.set!.call(el, value);
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
const click = (el: Element | null | undefined) =>
  act(async () => (el as HTMLElement).click());
const fieldError = (id: string) => text(`#${id}-error`);

/** Each check: where, and the English it showed before. */
type Seen = [string, () => string | null, string];

const loginWords: Seen[] = [
  ["heading", () => text("h1"), "Sign in"],
  ["welcome", () => text("h1 + p"), "Welcome back to DMP-Researcher."],
  ["username label", () => label("login-username"), "Username"],
  ["password label", () => label("login-password"), "Password"],
  ["submit", () => text('button[type="submit"]'), "Sign in"],
  ["sign-up line", () => all("form ~ p")[0], "Don't have an account? Sign up"],
  [
    "how it works",
    () => all("form ~ p")[1],
    "New here? See how DMP-Researcher works",
  ],
  [
    "show password",
    () => attr('button[aria-label][type="button"]', "aria-label"),
    "Show password",
  ],
];

const registerWords: Seen[] = [
  ["heading", () => text("h1"), "Create your account"],
  [
    "intro",
    () => text("h1 + p"),
    "Sign up as a researcher to draft and manage your Data Management Plans.",
  ],
  [
    "step titles",
    () => all("h2").join(" | "),
    "Account type | Personal information | Affiliation (สังกัด) | Sign-in details",
  ],
  [
    "account type step",
    () => text("section:nth-of-type(1) h2 + p"),
    "This decides who approves your plans. You can't change it later.",
  ],
  [
    "account types label",
    () => attr('[role="radiogroup"]', "aria-label"),
    "Account type",
  ],
  [
    "institutional",
    () => text('[role="radio"]:nth-child(1) .font-medium'),
    "Institutional researcher",
  ],
  [
    "institutional, described",
    () => all('[role="radio"]:nth-child(1) .mt-1')[0],
    "You belong to a university, institute or agency. Your plans go to its committee for approval.",
  ],
  [
    "citizen",
    () => text('[role="radio"]:nth-child(2) .font-medium'),
    "Citizen researcher",
  ],
  [
    "citizen, described",
    () => all('[role="radio"]:nth-child(2) .mt-1')[0],
    "You research independently. You finalize your own plans, and your evidence stands behind them.",
  ],
  ["title", () => label("reg-title"), "Title(optional)"],
  ["no title", () => text('#reg-title option[value=""]'), "None"],
  ["first name", () => label("reg-name"), "First name"],
  ["last name", () => label("reg-surname"), "Last name"],
  ["email", () => label("reg-email"), "Email"],
  ["phone", () => label("reg-phone"), "Phone(optional)"],
  [
    "phone example",
    () => attr("#reg-phone", "placeholder"),
    "e.g. 081 234 5678",
  ],
  ["ORCID", () => label("reg-orcid"), "ORCID iD(optional)"],
  [
    "ORCID hint",
    () => text("#reg-orcid-hint"),
    "Used to identify you as a contributor on your plans.",
  ],
  [
    "affiliation step",
    () => all("h2 + p")[1],
    "The organisation whose committee will approve your plans.",
  ],
  ["organisation", () => label("reg-organization"), "Organisation"],
  [
    "organisation example",
    () => attr("#reg-organization", "placeholder"),
    "e.g. King Mongkut's Institute of Technology Ladkrabang",
  ],
  [
    "department",
    () => label("reg-department"),
    "Faculty / department(optional)",
  ],
  [
    "department example",
    () => attr("#reg-department", "placeholder"),
    "e.g. Faculty of Science",
  ],
  ["position", () => label("reg-position"), "Position(optional)"],
  [
    "position example",
    () => attr("#reg-position", "placeholder"),
    "e.g. Lecturer, PhD student",
  ],
  ["username", () => label("reg-username"), "Username"],
  [
    "username hint",
    () => text("#reg-username-hint"),
    "Lowercase letters, numbers, dots, dashes or underscores.",
  ],
  ["password", () => label("reg-password"), "Password"],
  [
    "password hint",
    () => text("#reg-password-hint"),
    "At least 8 characters, with a letter and a number.",
  ],
  ["confirm", () => label("reg-confirm_password"), "Re-enter password"],
  ["submit", () => text('button[type="submit"]'), "Create account"],
  [
    "sign-in line",
    () => all("form ~ p")[0],
    "Already have an account? Sign in",
  ],
];

const TITLES = [
  "Mr.",
  "Ms.",
  "Mrs.",
  "Dr.",
  "Asst. Prof.",
  "Assoc. Prof.",
  "Prof.",
];

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  useToastStore.setState({ toasts: [] });
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

const englishAsBefore = (words: Seen[]) => {
  for (const [where, read, english] of words)
    expect([where, read()]).toEqual([where, english]);
};
const thaiNow = (words: Seen[], keepAsIs: string[] = []) => {
  for (const [where, read, english] of words) {
    if (keepAsIs.includes(where)) continue;
    const now = read();
    expect([where, now && THAI.test(now)]).toEqual([where, true]);
    expect([where, now]).not.toEqual([where, english]);
  }
};

describe("sign in", () => {
  it("English: every word as before, and the tab title", async () => {
    render(<Login />);
    englishAsBefore(loginWords);
    await vi.waitFor(() =>
      expect(document.title).toBe("Sign in | DMP-Researcher"),
    );
  });

  it("Thai: every word in Thai, and the tab title", async () => {
    useLocaleStore.setState({ locale: "th" });
    render(<Login />);
    thaiNow(loginWords);
    await vi.waitFor(() => expect(document.title).toMatch(THAI));
  });

  it("follows a change of language while it shows", () => {
    render(<Login />);
    setLocale("th");
    thaiNow(loginWords);
    setLocale("en");
    englishAsBefore(loginWords);
  });

  it("show/hide password: in either language", async () => {
    render(<Login />);
    const toggle = () => $('button[aria-label][type="button"]');
    await click(toggle());
    expect(toggle()!.getAttribute("aria-label")).toBe("Hide password");
    setLocale("th");
    expect(toggle()!.getAttribute("aria-label")).toMatch(THAI);
  });

  it("nothing typed: the same English as before, or Thai, and it follows the language", async () => {
    render(<Login />);
    await submit();
    expect(text('[role="alert"]')).toBe("Enter your username and password.");
    setLocale("th");
    expect(text('[role="alert"]')).toMatch(THAI);
  });
});

describe("sign up", () => {
  it("English: every word as before, and the tab title", async () => {
    render(<Register />);
    englishAsBefore(registerWords);
    await vi.waitFor(() =>
      expect(document.title).toBe("Sign up | DMP-Researcher"),
    );
  });

  it("Thai: every word in Thai, and the tab title", async () => {
    useLocaleStore.setState({ locale: "th" });
    render(<Register />);
    thaiNow(registerWords);
    // Kept as it is: a format, not words.
    expect(attr("#reg-orcid", "placeholder")).toBe("0000-0002-1825-0097");
    await vi.waitFor(() => expect(document.title).toMatch(THAI));
  });

  it("follows a change of language while it shows", () => {
    render(<Register />);
    setLocale("th");
    thaiNow(registerWords);
    setLocale("en");
    englishAsBefore(registerWords);
  });

  it("an optional field says so in the chosen language", () => {
    render(<Register />);
    expect(label("reg-phone")).toBe("Phone(optional)");
    setLocale("th");
    for (const id of [
      "reg-title",
      "reg-phone",
      "reg-orcid",
      "reg-department",
      "reg-position",
    ]) {
      expect(label(id)).not.toContain("(optional)");
      expect(label(id)!.endsWith(translate("auth.optional"))).toBe(true);
    }
  });

  it("affiliation and address: English as before (with the Thai word), Thai alone in Thai", async () => {
    render(<Register />);
    expect(all("h2")[2]).toBe("Affiliation (สังกัด)");
    setLocale("th");
    expect(all("h2")[2]).toBe("สังกัด");

    setLocale("en");
    await click($('[role="radio"]:nth-child(2)'));
    expect(all("h2")[2]).toBe("Address (ที่อยู่)");
    expect(all("h2 + p")[1]).toBe(
      "You aren't affiliated with an organisation, so nobody else signs your plans off.",
    );
    expect(label("reg-address")).toBe("Address(optional)");
    expect(text("#reg-address-hint")).toBe(
      "Where you're based, e.g. district and province.",
    );
    setLocale("th");
    expect(all("h2")[2]).toBe("ที่อยู่");
    for (const now of [
      all("h2 + p")[1],
      label("reg-address"),
      text("#reg-address-hint"),
    ])
      expect(now).toMatch(THAI);
  });

  it("the Thai under each account type: shown in English, not repeated in Thai", () => {
    render(<Register />);
    const thaiLines = () => all('[role="radio"] .text-xs:not(.mt-1)');
    expect(thaiLines()).toEqual(["มีสังกัด", "ไม่มีสังกัด"]);
    setLocale("th");
    expect(thaiLines()).toEqual([]);
  });

  it("titles: the same values sent, words for them in the chosen language", async () => {
    const register = vi.fn(async () => ({ ok: true as const }));
    useAuthStore.setState({ register } as never);
    useLocaleStore.setState({ locale: "th" });
    render(<Register />);
    const options = () => [
      ...host.querySelectorAll<HTMLOptionElement>("#reg-title option"),
    ];
    expect(options().map((o) => o.value)).toEqual(["", ...TITLES]);
    for (const o of options()) expect(o.textContent).toMatch(THAI);
    setLocale("en");
    expect(options().map((o) => o.textContent)).toEqual(["None", ...TITLES]);
    setLocale("th");

    await choose("reg-title", "Dr.");
    for (const [id, value] of [
      ["reg-name", "Aran"],
      ["reg-surname", "Chai"],
      ["reg-email", "aran@example.org"],
      ["reg-organization", "KMITL"],
      ["reg-username", "aran"],
      ["reg-password", "secret123"],
      ["reg-confirm_password", "secret123"],
    ])
      await type(id, value);
    await submit();
    expect(register).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Dr." }),
    );
  });

  it("the form's checks: English as before, Thai in Thai, and they follow the language", async () => {
    render(<Register />);
    await submit();
    const shown = () => ({
      name: fieldError("reg-name"),
      surname: fieldError("reg-surname"),
      email: fieldError("reg-email"),
      organization: fieldError("reg-organization"),
      username: fieldError("reg-username"),
      password: fieldError("reg-password"),
    });
    expect(shown()).toEqual({
      name: "First name is required",
      surname: "Last name is required",
      email: "Enter a valid email address",
      organization: "Your organisation is required",
      username: "At least 3 characters",
      password: "At least 8 characters",
    });
    setLocale("th");
    for (const now of Object.values(shown())) expect(now).toMatch(THAI);
  });

  it("a taken username, found on leaving the field: the same words as on sign-up, in Thai too", async () => {
    vi.spyOn(authApi, "isUsernameAvailable").mockResolvedValue(false);
    useLocaleStore.setState({ locale: "th" });
    render(<Register />);
    await type("reg-username", "aran");
    await act(async () => {
      $("#reg-username")!.dispatchEvent(
        new FocusEvent("focusout", { bubbles: true }),
      );
    });
    await vi.waitFor(() =>
      expect(fieldError("reg-username")).toBe(translate("auth.usernameTaken")),
    );
    setLocale("en");
    expect(fieldError("reg-username")).toBe("That username is already taken.");
  });

  it("signed up: a welcome with their name, as a message", async () => {
    useAuthStore.setState({
      register: vi.fn(async () => ({ ok: true as const })),
    } as never);
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    render(<Register />);
    for (const [id, value] of [
      ["reg-name", "Aran"],
      ["reg-surname", "Chai"],
      ["reg-email", "aran@example.org"],
      ["reg-organization", "KMITL"],
      ["reg-username", "aran"],
      ["reg-password", "secret123"],
      ["reg-confirm_password", "secret123"],
    ])
      await type(id, value);
    await submit();
    expect(toast).toHaveBeenCalledOnce();
    const input = toast.mock.calls[0][0];
    expect(input.title).toMatchObject({ vars: { name: "Aran" } });
    expect(typeof input.title).toBe("object");
    expect(typeof input.description).toBe("object");
    expect(
      useToastStore.getState().toasts.map((t) => [t.title, t.description]),
    ).toEqual([
      ["Welcome, Aran", "Your account is ready. Start by creating a project."],
    ]);
  });
});
