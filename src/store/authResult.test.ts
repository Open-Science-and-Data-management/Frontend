import { afterEach, describe, expect, it, vi } from "vitest";
import { authApi } from "@/api/authApi";
import { ApiError } from "@/api/http";
import { useAuthStore } from "@/store/authStore";
import { translate, useLocaleStore, type MessageKey } from "@/i18n";

/**
 * F11/F17 phase 2C: a failed sign-in or sign-up says what went wrong as a
 * message the form puts into words (in the language chosen while it shows),
 * not as English text. Which field it's about, and that it failed, are as
 * before.
 */

const api = (code: string, message: string, status = 400) =>
  new ApiError({ status, code, message });
const store = () => useAuthStore.getState();
const form = { username: "aran" } as never;

afterEach(() => vi.restoreAllMocks());

const known: [string, string, MessageKey, string, ("username" | "email")?][] = [
  [
    "invalid_credentials",
    "Bad credentials",
    "auth.badSignIn" as MessageKey,
    "Username or password is incorrect.",
  ],
  [
    "username_taken",
    "taken",
    "auth.usernameTaken" as MessageKey,
    "That username is already taken.",
    "username",
  ],
  [
    "email_taken",
    "taken",
    "auth.emailTaken" as MessageKey,
    "An account with this email already exists.",
    "email",
  ],
];

describe("signing in and signing up, refused for a reason the app knows", () => {
  for (const [code, serverWords, key, english, field] of known) {
    for (const action of ["signIn", "register"] as const) {
      it(`${action}, ${code}: a message, the field as before`, async () => {
        vi.spyOn(authApi, action).mockRejectedValueOnce(api(code, serverWords));
        const result =
          action === "signIn"
            ? await store().signIn("aran", "pw")
            : await store().register(form);
        expect(result).toEqual(
          field
            ? { ok: false, field, error: { key } }
            : { ok: false, error: { key } },
        );
      });
    }
    it(`${code}: the same English as before, and Thai when chosen`, () => {
      expect(translate(key)).toBe(english);
      useLocaleStore.setState({ locale: "th" });
      expect(translate(key)).toMatch(/[\u0E00-\u0E7F]/);
    });
  }
});

describe("refused for any other reason", () => {
  it("a server code the app has no words for: the server's own reason", async () => {
    vi.spyOn(authApi, "signIn").mockRejectedValueOnce(
      api("account_locked", "Your account is locked.", 423),
    );
    expect(await store().signIn("aran", "pw")).toEqual({
      ok: false,
      error: "Your account is locked.",
    });
  });

  it("the server out of reach: the app's own message for it", async () => {
    vi.spyOn(authApi, "signIn").mockRejectedValueOnce(
      api(
        "network",
        "Couldn't reach the server. Check your connection and try again.",
        0,
      ),
    );
    expect(await store().signIn("aran", "pw")).toEqual({
      ok: false,
      error: { key: "error.network" },
    });
  });

  it("not an API error at all: the general message, as before", async () => {
    vi.spyOn(authApi, "register").mockRejectedValueOnce(
      new TypeError("x is undefined"),
    );
    const result = await store().register(form);
    expect(result).toEqual({ ok: false, error: { key: "auth.failed" } });
    expect(translate("auth.failed" as MessageKey)).toBe(
      "Something went wrong. Please try again.",
    );
  });

  it("a sign-in that works: ok, as before", async () => {
    vi.spyOn(authApi, "signIn").mockResolvedValueOnce({
      user_id: "u1",
      name: "Aran",
    } as never);
    expect(await store().signIn("aran", "pw")).toEqual({ ok: true });
    useAuthStore.getState().logout();
  });
});
