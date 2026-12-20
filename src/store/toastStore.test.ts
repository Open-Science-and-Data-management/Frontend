import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useToastStore } from "@/store/toastStore";
import { useLocaleStore, type MessageKey } from "@/i18n";

/**
 * F11/F17 phase 1: a toast's text can be a message to translate as it's
 * shown ({ key, vars }) besides a plain string. Everything else about a
 * toast (its id, order, six seconds on screen, dismissing) stays as it was.
 */

const toasts = () => useToastStore.getState().toasts;
/** As the existing tests read toasts. */
const titles = () => toasts().map((t) => t.title);

beforeEach(() => {
  vi.useFakeTimers();
  useToastStore.setState({ toasts: [] });
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe("string toasts (as every caller sends today)", () => {
  it("are kept as they were sent, in order, each with its own id", () => {
    const a = useToastStore
      .getState()
      .toast({ title: "First", description: "one" });
    const b = useToastStore
      .getState()
      .toast({ title: "Second", variant: "destructive" });
    expect(a).not.toBe(b);
    expect(toasts()).toEqual([
      { id: a, title: "First", description: "one" },
      { id: b, title: "Second", variant: "destructive" },
    ]);
    expect(titles()).toEqual(["First", "Second"]);
  });

  it("go after six seconds, not before", () => {
    useToastStore.getState().toast({ title: "Saved" });
    vi.advanceTimersByTime(5999);
    expect(titles()).toEqual(["Saved"]);
    vi.advanceTimersByTime(1);
    expect(titles()).toEqual([]);
  });

  it("dismissing one leaves the others", () => {
    const a = useToastStore.getState().toast({ title: "A" });
    useToastStore.getState().toast({ title: "B" });
    useToastStore.getState().dismiss(a);
    expect(titles()).toEqual(["B"]);
  });
});

describe("message toasts", () => {
  const unread = { key: "nav.badge.unread" as MessageKey, vars: { count: 3 } };
  const account = {
    key: "nav.account" as MessageKey,
    vars: { name: "Aran", role: "Researcher" },
  };
  const waiting = {
    key: "nav.badge.waiting" as MessageKey,
    vars: { count: 2 },
  };

  it("keep the messages themselves, values and all: what the toaster shows", () => {
    useToastStore.getState().toast({
      title: unread,
      description: account,
      action: { label: waiting, onClick: () => {} },
    });
    expect(toasts()[0].messages).toEqual({
      title: unread,
      description: account,
      actionLabel: waiting,
    });
  });

  it("also carry their words when sent, for code that reads a toast as text (titles())", () => {
    useToastStore.getState().toast({ title: unread, description: account });
    expect(titles()).toEqual(["3 unread"]);
    expect(toasts()[0].description).toBe("Account: Aran, Researcher");
  });

  it("keep the rest of the toast as sent: its kind, and its button's words and action", () => {
    const onClick = vi.fn();
    useToastStore.getState().toast({
      title: unread,
      variant: "destructive",
      action: { label: waiting, onClick },
    });
    const [t] = toasts();
    expect(t.variant).toBe("destructive");
    expect(t.action?.label).toBe("2 waiting");
    t.action?.onClick();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("are kept as sent when the language changes afterwards", () => {
    useToastStore.getState().toast({ title: unread });
    useLocaleStore.getState().setLocale("th");
    expect(toasts()[0].messages).toEqual({ title: unread });
  });

  it("can mix with string parts: only the message parts are kept as messages", () => {
    useToastStore.getState().toast({ title: "Plain", description: account });
    expect(toasts()[0]).toMatchObject({
      title: "Plain",
      description: "Account: Aran, Researcher",
      messages: { description: account },
    });
    expect(toasts()[0].messages).not.toHaveProperty("title");
  });

  it("string toasts carry no messages at all (their shape is unchanged)", () => {
    useToastStore
      .getState()
      .toast({ title: "Plain", action: { label: "Undo", onClick: () => {} } });
    expect(toasts()[0]).not.toHaveProperty("messages");
    expect(toasts()[0].action?.label).toBe("Undo");
  });

  it("go after six seconds and are dismissed like any other", () => {
    const a = useToastStore.getState().toast({ title: unread });
    useToastStore.getState().toast({ title: unread });
    useToastStore.getState().dismiss(a);
    expect(toasts()).toHaveLength(1);
    vi.advanceTimersByTime(6000);
    expect(toasts()).toHaveLength(0);
  });
});
