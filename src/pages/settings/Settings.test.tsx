import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authApi } from "@/api/authApi";
import { ThemeProvider } from "@/components/ui/ThemeProvider";
import { useAuthStore } from "@/store/authStore";
import { useProjectStore } from "@/store/projectStore";
import { Settings } from "./Settings";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
// jsdom has no matchMedia; the theme provider asks it for the system theme.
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

/** Audit F-2: a profile saved for u1 never lands after u2 signed in. */

const person = (user_id: string) =>
  ({
    user_id,
    role: "researcher",
    name: `Name ${user_id}`,
    surname: "S",
    email: `${user_id}@example.org`,
  }) as never;

let container: HTMLDivElement;
let root: Root;
const button = (name: string) =>
  [...container.querySelectorAll("button")].find(
    (b) => b.textContent === name,
  )!;

beforeEach(async () => {
  localStorage.clear();
  useAuthStore.setState({ userId: "u1", user: person("u1") });
  useProjectStore.setState({ users: [person("u1")] });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () =>
    root.render(
      <HelmetProvider>
        <ThemeProvider>
          <Settings />
        </ThemeProvider>
      </HelmetProvider>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useAuthStore.setState({ userId: null, user: null });
  vi.restoreAllMocks();
});

describe("Settings: saving the profile (F-2)", () => {
  it("u1's save answering after u2 signed in doesn't make u2's tab u1's", async () => {
    let answer!: (user: unknown) => void;
    vi.spyOn(authApi, "updateMe").mockReturnValueOnce(
      new Promise((res) => {
        answer = res;
      }) as never,
    );
    await act(async () => button("Edit profile").click());
    await act(async () => button("Save changes").click());
    expect(authApi.updateMe).toHaveBeenCalled();

    act(() => {
      useAuthStore.setState({ userId: null, user: null });
      useAuthStore.setState({ userId: "u2", user: person("u2") });
    });
    await act(async () =>
      answer({ ...(person("u1") as object), name: "Saved u1" }),
    );

    expect(useAuthStore.getState().userId).toBe("u2");
    expect(useAuthStore.getState().user?.user_id).toBe("u2");
    expect(
      useProjectStore.getState().users.find((u) => u.user_id === "u1"),
    ).toBeUndefined();
  });

  it("u1's save failing after u2 signed in doesn't tell u2 their profile wasn't saved", async () => {
    const { useToastStore } = await import("@/store/toastStore");
    const toast = vi.spyOn(useToastStore.getState(), "toast");
    let fail!: (err: unknown) => void;
    vi.spyOn(authApi, "updateMe").mockReturnValueOnce(
      new Promise((_, rej) => {
        fail = rej;
      }) as never,
    );
    await act(async () => button("Edit profile").click());
    await act(async () => button("Save changes").click());
    act(() => {
      useAuthStore.setState({ userId: null, user: null });
      useAuthStore.setState({ userId: "u2", user: person("u2") });
    });
    await act(async () => fail(new Error("unauthorized")));
    expect(toast).not.toHaveBeenCalled();
  });

  it("control: a save answering in the same session is shown", async () => {
    vi.spyOn(authApi, "updateMe").mockResolvedValueOnce({
      ...(person("u1") as object),
      name: "Saved u1",
    } as never);
    await act(async () => button("Edit profile").click());
    await act(async () => button("Save changes").click());
    expect(useAuthStore.getState().user?.name).toBe("Saved u1");
  });
});
