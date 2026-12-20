import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "@/components/ui/toast";
import { useToastStore } from "@/store/toastStore";
import { useLocaleStore, type MessageKey } from "@/i18n";

/**
 * F11/F17 phase 1: a message toast is put into words as it's shown, in the
 * language chosen then, and changes when the language does. A string toast
 * shows as it was sent.
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

const shown = () =>
  [...host.querySelectorAll("[aria-live] > div")].map((el) =>
    [...el.querySelectorAll("p, button:not([aria-label])")].map(
      (n) => n.textContent,
    ),
  );
const toast = (
  t: Parameters<ReturnType<typeof useToastStore.getState>["toast"]>[0],
) => act(() => void useToastStore.getState().toast(t));
const setLocale = (locale: "th" | "en") =>
  act(() => useLocaleStore.getState().setLocale(locale));

beforeEach(() => {
  vi.useFakeTimers();
  useToastStore.setState({ toasts: [] });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<Toaster />));
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.clearAllTimers();
  vi.useRealTimers();
});

const unread = { key: "nav.badge.unread" as MessageKey, vars: { count: 3 } };
const account = {
  key: "nav.account" as MessageKey,
  vars: { name: "Aran", role: "Researcher" },
};

describe("a string toast", () => {
  it("shows its text exactly as sent, in either language", () => {
    toast({
      title: "Couldn't restore the plan",
      description: "Please try again.",
      action: { label: "Try again", onClick: () => {} },
    });
    expect(shown()).toEqual([
      ["Couldn't restore the plan", "Please try again.", "Try again"],
    ]);
    setLocale("th");
    expect(shown()).toEqual([
      ["Couldn't restore the plan", "Please try again.", "Try again"],
    ]);
  });
});

describe("a message toast", () => {
  it("shows in English", () => {
    toast({ title: unread, description: account });
    expect(shown()).toEqual([["3 unread", "Account: Aran, Researcher"]]);
  });

  it("shows in Thai", () => {
    setLocale("th");
    toast({ title: unread, description: account });
    expect(shown()).toEqual([
      ["ยังไม่อ่าน 3 รายการ", "บัญชี: Aran, Researcher"],
    ]);
  });

  it("follows a change of language while it's on screen, its values kept", () => {
    toast({ title: unread, description: account });
    setLocale("th");
    expect(shown()).toEqual([
      ["ยังไม่อ่าน 3 รายการ", "บัญชี: Aran, Researcher"],
    ]);
    setLocale("en");
    expect(shown()).toEqual([["3 unread", "Account: Aran, Researcher"]]);
  });

  it("puts its button's label into words too, and the button still works", () => {
    const onClick = vi.fn();
    toast({
      title: unread,
      action: {
        label: { key: "nav.badge.waiting", vars: { count: 2 } },
        onClick,
      },
    });
    expect(shown()).toEqual([["3 unread", "2 waiting"]]);
    setLocale("th");
    expect(shown()).toEqual([["ยังไม่อ่าน 3 รายการ", "รอพิจารณา 2 รายการ"]]);
    act(() =>
      (
        host.querySelector("button:not([aria-label])") as HTMLButtonElement
      ).click(),
    );
    expect(onClick).toHaveBeenCalledOnce();
    expect(shown()).toEqual([]);
  });

  it("sits among string toasts in the order they came", () => {
    toast({ title: "First" });
    toast({ title: unread });
    toast({ title: "Last" });
    expect(shown()).toEqual([["First"], ["3 unread"], ["Last"]]);
  });

  it("is dismissed by its close button, and goes after six seconds", () => {
    toast({ title: unread });
    toast({ title: account });
    act(() =>
      (
        host.querySelector(
          '[aria-label="Dismiss notification"]',
        ) as HTMLButtonElement
      ).click(),
    );
    expect(shown()).toEqual([["Account: Aran, Researcher"]]);
    act(() => vi.advanceTimersByTime(5999));
    expect(shown()).toHaveLength(1);
    act(() => vi.advanceTimersByTime(1));
    expect(shown()).toEqual([]);
  });

  it("with a key the app doesn't have, shows the key rather than breaking the page", () => {
    toast({ title: { key: "no.such.message" as MessageKey } });
    expect(shown()).toEqual([["no.such.message"]]);
  });
});
