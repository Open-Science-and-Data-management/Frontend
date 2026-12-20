import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authApi } from "@/api/authApi";
import { ApiError } from "@/api/http";
import { Login } from "@/pages/login/Login";
import { Register } from "@/pages/login/Register";
import { useLocaleStore } from "@/i18n";

/**
 * F11/F17 phase 2C: the sign-in and sign-up forms put the store's reason
 * into words themselves, in the language chosen while it shows, and follow a
 * change of language. Their own checks (empty fields, the schema) show as
 * before.
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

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
const type = (id: string, value: string) =>
  act(() => {
    const el = host.querySelector(`#${id}`) as HTMLInputElement;
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    )!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
const submit = () =>
  act(async () => {
    host
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
const setLocale = (locale: "th" | "en") =>
  act(() => useLocaleStore.getState().setLocale(locale));
const alertText = () =>
  host.querySelector('[role="alert"]')?.textContent ?? null;
const fieldError = (id: string) =>
  host.querySelector(`#${id}-error`)?.textContent ?? null;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe("sign in", () => {
  const refuse = (code: string, message: string, status = 401) =>
    vi
      .spyOn(authApi, "signIn")
      .mockRejectedValueOnce(new ApiError({ status, code, message }));
  const signIn = async () => {
    render(<Login />);
    type("login-username", "aran");
    type("login-password", "secret123");
    await submit();
  };

  it("wrong password: in English, then in Thai once chosen, then English again", async () => {
    refuse("invalid_credentials", "Bad credentials");
    await signIn();
    await vi.waitFor(() =>
      expect(alertText()).toBe("Username or password is incorrect."),
    );
    setLocale("th");
    expect(alertText()).toMatch(/[\u0E00-\u0E7F]/);
    expect(alertText()).not.toContain("incorrect");
    setLocale("en");
    expect(alertText()).toBe("Username or password is incorrect.");
  });

  it("in Thai from the start", async () => {
    setLocale("th");
    refuse("invalid_credentials", "Bad credentials");
    await signIn();
    await vi.waitFor(() => expect(alertText()).toMatch(/[\u0E00-\u0E7F]/));
  });

  it("a reason the app has no words for: the server's, as it gave it", async () => {
    refuse("account_locked", "Your account is locked.", 423);
    await signIn();
    await vi.waitFor(() => expect(alertText()).toBe("Your account is locked."));
  });

  it("the form's own check (nothing typed) shows as before", async () => {
    const signInApi = vi.spyOn(authApi, "signIn");
    render(<Login />);
    await submit();
    expect(alertText()).toBe("Enter your username and password.");
    expect(signInApi).not.toHaveBeenCalled();
  });
});

describe("sign up", () => {
  const fill = () => {
    type("reg-name", "Aran");
    type("reg-surname", "S");
    type("reg-email", "aran@example.org");
    type("reg-organization", "Chulalongkorn University");
    type("reg-username", "aran");
    type("reg-password", "secret123");
    type("reg-confirm_password", "secret123");
  };

  it("email taken: under the email field, and it follows the language", async () => {
    vi.spyOn(authApi, "register").mockRejectedValueOnce(
      new ApiError({ status: 409, code: "email_taken", message: "taken" }),
    );
    render(<Register />);
    fill();
    await submit();
    await vi.waitFor(() =>
      expect(fieldError("reg-email")).toBe(
        "An account with this email already exists.",
      ),
    );
    setLocale("th");
    expect(fieldError("reg-email")).toMatch(/[\u0E00-\u0E7F]/);
    setLocale("en");
    expect(fieldError("reg-email")).toBe(
      "An account with this email already exists.",
    );
  });

  it("username taken: under the username field", async () => {
    vi.spyOn(authApi, "register").mockRejectedValueOnce(
      new ApiError({ status: 409, code: "username_taken", message: "taken" }),
    );
    render(<Register />);
    fill();
    await submit();
    await vi.waitFor(() =>
      expect(fieldError("reg-username")).toBe(
        "That username is already taken.",
      ),
    );
  });

  it("the form's own checks show as before", async () => {
    const registerApi = vi.spyOn(authApi, "register");
    render(<Register />);
    await submit();
    expect(fieldError("reg-name")).toBe("First name is required");
    expect(registerApi).not.toHaveBeenCalled();
  });
});
