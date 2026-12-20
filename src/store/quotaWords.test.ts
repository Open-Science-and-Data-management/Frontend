import { afterEach, describe, expect, it } from "vitest";
import { useLocaleStore } from "@/i18n";
import { formatTokensLeft, useQuotaStore } from "@/store/quotaStore";

/**
 * Tokens left, in words: the value the app counts with (a number, Infinity
 * for an account with no limit, null while the server hasn't said) is kept
 * apart from how it's shown, and only the showing follows the language.
 */
afterEach(() => {
  useLocaleStore.setState({ locale: "en" });
  useQuotaStore.setState({ quota: null, status: "idle" });
});

describe("formatTokensLeft", () => {
  it("in English, as before", () => {
    expect(formatTokensLeft(null, "en")).toBe("…");
    expect(formatTokensLeft(Number.POSITIVE_INFINITY, "en")).toBe("Unlimited");
    expect(formatTokensLeft(1200, "en")).toBe("1,200");
    expect(formatTokensLeft(0, "en")).toBe("0");
  });

  it("in Thai", () => {
    expect(formatTokensLeft(null, "th")).toBe("…");
    expect(formatTokensLeft(Number.POSITIVE_INFINITY, "th")).toBe("ไม่จำกัด");
    expect(formatTokensLeft(1200, "th")).toBe("1,200");
  });

  it("in the chosen language when none is named", () => {
    expect(formatTokensLeft(Number.POSITIVE_INFINITY)).toBe("Unlimited");
    useLocaleStore.setState({ locale: "th" });
    expect(formatTokensLeft(Number.POSITIVE_INFINITY)).toBe("ไม่จำกัด");
  });
});

describe("the value counted with doesn't change with the language", () => {
  for (const locale of ["en", "th"] as const)
    it(`in ${locale === "en" ? "English" : "Thai"}`, () => {
      useLocaleStore.setState({ locale });
      const { tokensLeft, hasTokensFor } = useQuotaStore.getState();
      expect(tokensLeft()).toBeNull();
      expect(hasTokensFor(10)).toBe(true);

      useQuotaStore.setState({
        quota: { used: 100, limit: 1000, resets_at: null },
      } as never);
      expect(tokensLeft()).toBe(900);
      expect(hasTokensFor(900)).toBe(true);
      expect(hasTokensFor(901)).toBe(false);

      useQuotaStore.setState({
        quota: { used: 5000, limit: 0, resets_at: null },
      } as never);
      expect(tokensLeft()).toBe(Number.POSITIVE_INFINITY);
      expect(hasTokensFor(1_000_000)).toBe(true);
    });
});
