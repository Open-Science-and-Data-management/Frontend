import { afterEach, describe, expect, it } from "vitest";
import { messages, translate, useLocaleStore, type MessageKey } from "@/i18n";
import { registrationSchema } from "@/schemas/user";

/**
 * Auth localization: the sign-up checks name their message by key, which
 * the form puts into words when it shows. In English the words are exactly
 * as before; in Thai, Thai.
 */

const valid = {
  account_type: "institutional",
  name: "Aran",
  surname: "Chai",
  email: "aran@example.org",
  organization: "KMITL",
  username: "aran",
  password: "secret123",
  confirm_password: "secret123",
};

const messagesFor = (patch: Record<string, unknown>, field: string) => {
  const parsed = registrationSchema.safeParse({ ...valid, ...patch });
  expect(parsed.success).toBe(false);
  return parsed.success
    ? []
    : parsed.error.issues
        .filter((i) => i.path[0] === field)
        .map((i) => i.message);
};

const cases: [string, Record<string, unknown>, string, string][] = [
  ["first name missing", { name: " " }, "name", "First name is required"],
  ["last name missing", { surname: "" }, "surname", "Last name is required"],
  ["email invalid", { email: "nope" }, "email", "Enter a valid email address"],
  ["phone invalid", { phone: "12" }, "phone", "Enter a valid phone number"],
  [
    "ORCID invalid",
    { orcid: "123" },
    "orcid",
    "ORCID looks like 0000-0002-1825-0097",
  ],
  ["username short", { username: "ab" }, "username", "At least 3 characters"],
  [
    "username long",
    { username: "a".repeat(31) },
    "username",
    "At most 30 characters",
  ],
  [
    "username characters",
    { username: "ab cd!" },
    "username",
    "Use lowercase letters, numbers, dots, dashes or underscores",
  ],
  [
    "password short",
    { password: "a1", confirm_password: "a1" },
    "password",
    "At least 8 characters",
  ],
  [
    "password without a letter",
    { password: "12345678", confirm_password: "12345678" },
    "password",
    "Include at least one letter",
  ],
  [
    "password without a number",
    { password: "abcdefgh", confirm_password: "abcdefgh" },
    "password",
    "Include at least one number",
  ],
  [
    "passwords differ",
    { confirm_password: "other123" },
    "confirm_password",
    "Passwords don't match",
  ],
  [
    "organisation missing",
    { organization: "" },
    "organization",
    "Your organisation is required",
  ],
];

afterEach(() => useLocaleStore.setState({ locale: "en" }));

describe("sign-up checks", () => {
  it.each(cases)(
    "%s: a message key, in the same English as before",
    (_name, patch, field, english) => {
      const found = messagesFor(patch, field);
      expect(found.length).toBeGreaterThan(0);
      for (const key of found)
        expect(Object.prototype.hasOwnProperty.call(messages, key)).toBe(true);
      expect(found.map((key) => translate(key as MessageKey))).toContain(
        english,
      );
    },
  );

  it.each(cases)(
    "%s: Thai when Thai is chosen",
    (_name, patch, field, english) => {
      useLocaleStore.setState({ locale: "th" });
      for (const key of messagesFor(patch, field)) {
        const thai = translate(key as MessageKey);
        expect(thai).toMatch(/[\u0E00-\u0E7F]/);
        expect(thai).not.toBe(english);
      }
    },
  );

  it("a valid sign-up still passes, with the same output", () => {
    const parsed = registrationSchema.safeParse({
      ...valid,
      username: "Aran",
      title: "Dr.",
    });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data).toMatchObject({
      username: "aran",
      title: "Dr.",
    });
  });
});
