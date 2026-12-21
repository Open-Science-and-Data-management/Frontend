import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ConfirmProvider, useConfirm } from "@/components/ui/confirm-provider";
import { useLocaleStore } from "@/i18n";

/**
 * The confirm dialog's close button (the ×) is named in the chosen
 * language: "Close" in English, as before; "ปิด" in Thai; and it follows a
 * change of language while the dialog is open. Only its name changes:
 * closing, cancelling and confirming do what they did.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

/** The × button: the dialog's button with an aria-label. */
const closeButton = () =>
  document.body.querySelector(
    '[role="dialog"] button[aria-label]',
  ) as HTMLButtonElement | null;
const buttonByText = (text: string) =>
  [...document.body.querySelectorAll('[role="dialog"] button')].find(
    (b) => b.textContent?.trim() === text,
  ) as HTMLButtonElement | undefined;
const click = (el: Element | null | undefined) =>
  act(async () => {
    (el as HTMLElement).click();
  });

const showDialog = (onOpenChange = vi.fn(), onConfirm = vi.fn()) =>
  act(async () =>
    root.render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Delete this task?"
        description="It can't be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        onConfirm={onConfirm}
      />,
    ),
  );

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  useLocaleStore.setState({ locale: "en" });
});

describe("the close button's name", () => {
  it("in English, as before", async () => {
    await showDialog();
    expect(closeButton()?.getAttribute("aria-label")).toBe("Close");
  });

  it("in Thai", async () => {
    useLocaleStore.setState({ locale: "th" });
    await showDialog();
    expect(closeButton()?.getAttribute("aria-label")).toBe("ปิด");
  });

  it("follows a change of language while the dialog is open", async () => {
    await showDialog();
    act(() => useLocaleStore.getState().setLocale("th"));
    expect(closeButton()?.getAttribute("aria-label")).toBe("ปิด");
    act(() => useLocaleStore.getState().setLocale("en"));
    expect(closeButton()?.getAttribute("aria-label")).toBe("Close");
  });

  it("is the only accessible name the dialog itself words: the rest is the caller's", async () => {
    useLocaleStore.setState({ locale: "th" });
    await showDialog();
    const named = [
      ...document.body.querySelectorAll('[role="dialog"] [aria-label]'),
    ].map((e) => e.getAttribute("aria-label"));
    expect(named).toEqual(["ปิด"]);
    expect(buttonByText("Delete")).toBeDefined();
    expect(buttonByText("Keep")).toBeDefined();
  });
});

describe("what the buttons do doesn't change with the language", () => {
  for (const locale of ["en", "th"] as const) {
    const language = locale === "en" ? "English" : "Thai";

    it(`${language}: the × closes, without confirming`, async () => {
      useLocaleStore.setState({ locale });
      const onOpenChange = vi.fn();
      const onConfirm = vi.fn();
      await showDialog(onOpenChange, onConfirm);
      await click(closeButton());
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(onConfirm).not.toHaveBeenCalled();
    });

    it(`${language}: cancelling closes, confirming confirms`, async () => {
      useLocaleStore.setState({ locale });
      const onOpenChange = vi.fn();
      const onConfirm = vi.fn();
      await showDialog(onOpenChange, onConfirm);
      await click(buttonByText("Keep"));
      expect(onOpenChange).toHaveBeenCalledWith(false);
      expect(onConfirm).not.toHaveBeenCalled();
      await click(buttonByText("Delete"));
      expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it(`${language}: asked through useConfirm, the × answers no and confirming answers yes`, async () => {
      useLocaleStore.setState({ locale });
      let ask: ReturnType<typeof useConfirm> | null = null;
      const Asker = () => {
        ask = useConfirm();
        return null;
      };
      await act(async () =>
        root.render(
          <ConfirmProvider>
            <Asker />
          </ConfirmProvider>,
        ),
      );

      let first: Promise<boolean> | undefined;
      await act(async () => {
        first = ask!({
          title: "Discard changes?",
          confirmLabel: "Discard",
          cancelLabel: "Keep",
        });
      });
      expect(closeButton()?.getAttribute("aria-label")).toBe(
        locale === "en" ? "Close" : "ปิด",
      );
      await click(closeButton());
      await expect(first).resolves.toBe(false);
      expect(document.body.querySelector('[role="dialog"]')).toBeNull();

      let second: Promise<boolean> | undefined;
      await act(async () => {
        second = ask!({
          title: "Discard changes?",
          confirmLabel: "Discard",
          cancelLabel: "Keep",
        });
      });
      await click(buttonByText("Discard"));
      await expect(second).resolves.toBe(true);
    });
  }
});
