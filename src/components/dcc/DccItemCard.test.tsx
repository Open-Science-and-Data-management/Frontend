import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/api/dccApi", () => ({
  dccApi: {
    load: vi.fn(),
    save: vi.fn(),
    clear: vi.fn(),
    currentMode: vi.fn(() => "local"),
    suggest: vi.fn(),
  },
}));

import { dccApi } from "@/api/dccApi";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { DCC_CHECKLIST } from "@/config/dcc";
import { t, type DccAnswer } from "@/config/dcc/types";
import { useLocaleStore } from "@/i18n";
import { useAuthStore } from "@/store/authStore";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { DccItemCard } from "./DccItemCard";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Audit F-5, as the person sees it: an answer saved after the checklist
 * moved to another plan shows no error on the card.
 */

// A one-choice item, answered with an option that writes nothing to the
// plan, so no confirmation dialog comes in between.
const item = DCC_CHECKLIST.find(
  (i) =>
    i.kind !== "multi" &&
    !(i.options ?? []).some((o) =>
      o.writes?.some((w) => w.target === "dataset"),
    ) &&
    (i.options ?? []).some((o) => !o.writes?.length),
)!;
const option = item.options!.find((o) => !o.writes?.length)!;
const SAVE_ERROR = "Couldn't save the answer. Try again.";

let container: HTMLDivElement;
let root: Root;

const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const choose = async () => {
  const label = t(option.label);
  const target = [
    ...container.querySelectorAll("button, [role=radio], label"),
  ].find((el) => el.textContent?.includes(label)) as HTMLElement;
  expect(target).toBeDefined();
  await act(async () => target.click());
};

beforeEach(async () => {
  useLocaleStore.setState({ locale: "en" });
  useAuthStore.setState({ userId: "user-1" });
  useDmpStore.setState({
    openDmpId: "p1",
    status: "draft",
    draft: {} as never,
  });
  useDccStore.setState({
    dmpId: "p1",
    mode: "local",
    answers: {},
    suggestions: {},
    status: "ready",
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () =>
    root.render(
      <MemoryRouter>
        <ConfirmProvider>
          <DccItemCard item={item} disabled={false} />
        </ConfirmProvider>
      </MemoryRouter>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.mocked(dccApi.save).mockReset();
});

describe("DccItemCard: an answer saved after the checklist moved on (F-5)", () => {
  it("shows no error, and the answer went to the plan it was given on", async () => {
    const saved = deferred<DccAnswer>();
    vi.mocked(dccApi.save).mockReturnValueOnce(saved.promise);
    await choose();
    await vi.waitFor(() => expect(dccApi.save).toHaveBeenCalled());
    expect(vi.mocked(dccApi.save).mock.calls[0][0]).toBe("p1");

    act(() => useDccStore.setState({ dmpId: "p2", answers: {} }));
    await act(async () =>
      saved.resolve({
        item_id: item.id,
        status: "answered",
        option_ids: [option.id],
        answered_by: "user-1",
        answered_at: "2026-12-20T00:00:00Z",
      }),
    );

    expect(container.textContent).not.toContain(SAVE_ERROR);
    expect(useDccStore.getState().answers).toEqual({});
  });

  it("control: a save that fails does show the error", async () => {
    vi.mocked(dccApi.save).mockRejectedValueOnce(new Error("offline"));
    await choose();
    await vi.waitFor(() => expect(container.textContent).toContain(SAVE_ERROR));
  });
});
