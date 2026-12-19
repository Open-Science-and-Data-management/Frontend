import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dmpsApi, type ServerDmp } from "@/api/dmpsApi";
import { ApiError } from "@/api/http";
import { useDmpStore } from "@/store/dmpStore";
import { useToastStore } from "@/store/toastStore";
import { ConflictPanel } from "./ConflictPanel";
import { conflictLabel, conflictValue } from "./conflictText";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const base = {
  title: "Plan A",
  description: "Shared",
  dataset: [
    { dataset_id: "a", title: "Survey", type: "dataset", access: "open" },
    { dataset_id: "b", title: "Interviews", type: "dataset", access: "open" },
  ],
};

const plan = (draft: Record<string, unknown>, draft_revision: number) =>
  ({
    object: "dmp",
    dmp_id: "dmp-1",
    project_id: "p1",
    title: "Plan A",
    description: "",
    language: "eng",
    status: "draft",
    plan_mode: "institutional",
    active_version: null,
    created_at: "2025-01-01T00:00:00.000Z",
    updated_at: "2025-01-02T00:00:00.000Z",
    archived_at: null,
    researcher: { user_id: "u1", name: "Aran" },
    draft,
    draft_revision,
    versions: [],
  }) as unknown as ServerDmp;

const theirSave = (draft: Record<string, unknown>, revision: number) =>
  new ApiError({
    status: 409,
    code: "draft_conflict",
    message: "changed",
    details: { draft, draft_revision: revision },
  });

let container: HTMLDivElement;
let root: Root;
const text = () => container.textContent ?? "";
const button = (name: string, within: ParentNode = container) =>
  [...within.querySelectorAll("button")].find((b) => b.textContent === name)!;
const row = (key: string) => container.querySelector(`[data-conflict="${key}"]`)!;
const click = (el: HTMLElement) => act(async () => el.click());

beforeEach(async () => {
  localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  useDmpStore.setState({ openDmpId: null, dmps: [], draft: {}, conflict: null, saveState: "saved" });
  vi.spyOn(dmpsApi, "get").mockResolvedValue(plan(base, 3));
  useDmpStore.getState().openDmp("dmp-1");
  await vi.waitFor(() => expect(useDmpStore.getState().opening).toBe(false));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  useDmpStore.getState().abandonUnsaved();
  vi.restoreAllMocks();
});

/** This tab edits; its save meets the other tab's; the panel shows. */
const clashWith = async (edit: () => void, theirs: Record<string, unknown>, revision = 7) => {
  vi.spyOn(dmpsApi, "saveDraft").mockRejectedValueOnce(theirSave(theirs, revision));
  edit();
  await useDmpStore.getState().flushDraft("dmp-1");
  await act(async () => root.render(<ConflictPanel />));
};

describe("ConflictPanel (F8)", () => {
  it("shows nothing without a clash", async () => {
    await act(async () => root.render(<ConflictPanel />));
    expect(container.innerHTML).toBe("");
  });

  it("shows where each clash is, with before, this tab's and the saved value", async () => {
    await clashWith(
      () => {
        useDmpStore.getState().setField("dmp-1", "title", "Mine");
        useDmpStore.getState().updateDataset("dmp-1", "b", { access: "closed" });
      },
      {
        ...base,
        title: "Theirs",
        dataset: [base.dataset[0], { ...base.dataset[1], access: "shared" }],
      },
    );
    const title = row("title");
    expect(title.textContent).toContain("Title");
    expect(title.textContent).toContain("Plan A");
    expect(title.textContent).toContain("Mine");
    expect(title.textContent).toContain("Theirs");
    const access = row("dataset[b].access");
    expect(access.textContent).toContain("Research output “Interviews” › Access");
    expect(access.textContent).toContain("closed");
    expect(access.textContent).toContain("shared");
    expect(text()).toContain("2 left to choose");
  });

  it("applies only once every clash has a pick, and saves the picks", async () => {
    await clashWith(
      () => {
        useDmpStore.getState().setField("dmp-1", "title", "Mine");
        useDmpStore.getState().setField("dmp-1", "description", "Mine too");
      },
      { ...base, title: "Theirs", description: "Theirs too" },
    );
    const apply = button("Apply");
    expect(apply.disabled).toBe(true);

    await click(button("Keep mine", row("title")));
    expect(button("Keep mine", row("title")).getAttribute("aria-pressed")).toBe("true");
    expect(button("Apply").disabled).toBe(true);
    expect(text()).toContain("1 left to choose");

    await click(button("Keep server", row("description")));
    expect(button("Apply").disabled).toBe(false);

    const save = vi.mocked(dmpsApi.saveDraft).mockResolvedValueOnce({ draft_revision: 8, draft: {} });
    await click(button("Apply"));
    expect(save).toHaveBeenLastCalledWith(
      "dmp-1",
      expect.objectContaining({ title: "Mine", description: "Theirs too" }),
      7,
    );
    expect(container.innerHTML).toBe("");
  });

  it("says so when a newer saved copy cleared a pick", async () => {
    await clashWith(() => useDmpStore.getState().setField("dmp-1", "title", "Mine"), { ...base, title: "Theirs" });
    await click(button("Keep server", row("title")));
    vi.mocked(dmpsApi.get).mockResolvedValue(plan({ ...base, title: "Theirs again" }, 9));
    await act(async () => {
      await useDmpStore.getState().refreshDmp("dmp-1");
    });
    expect(text()).toContain("The saved values changed again");
    expect(button("Keep server", row("title")).getAttribute("aria-pressed")).toBe("false");
    expect(row("title").textContent).toContain("Theirs again");
    expect(button("Apply").disabled).toBe(true);
  });

  it("shows an output deleted here as removed, and keeps the other outputs", async () => {
    await clashWith(
      () => useDmpStore.getState().removeDataset("dmp-1", "b"),
      { ...base, dataset: [base.dataset[0], { ...base.dataset[1], title: "Interviews (edited)" }] },
    );
    const item = row("dataset[b]");
    expect(item.textContent).toContain("Removed");
    expect(item.textContent).toContain("Interviews (edited)");
    expect(useDmpStore.getState().draft.dataset?.map((d) => d.dataset_id)).toEqual(["a", "b"]);
  });
});

describe("conflict words", () => {
  it("tell not set, empty and removed apart", () => {
    expect(conflictValue(undefined, false)).toBe("Not set");
    expect(conflictValue(null, false)).toBe("Not set");
    expect(conflictValue("", false)).toBe("Empty");
    expect(conflictValue(undefined, true)).toBe("Removed");
    expect(conflictValue(true, false)).toBe("Yes");
    expect(conflictValue(["a", "b"], false)).toBe("a, b");
  });

  it("name nested fields and items", () => {
    const draft = { dataset: [{ dataset_id: "a", title: "Survey", preservation: { repository: "Zenodo" } }] };
    const at = { idKey: "dataset_id", id: "a" };
    expect(conflictLabel(["description"], [draft])).toBe("Description");
    expect(conflictLabel(["dataset", at], [draft])).toBe("Research output “Survey”");
    expect(conflictLabel(["dataset", at, "preservation", "repository"], [draft])).toBe(
      "Research output “Survey” › Repository",
    );
    // An item only the other copy still has is named from it.
    expect(conflictLabel(["dataset", { idKey: "dataset_id", id: "z" }], [{}, { dataset: [{ dataset_id: "z", title: "Gone here" }] }])).toBe(
      "Research output “Gone here”",
    );
  });
});

describe("ConflictPanel across plans (F5 layer 2, step 5)", () => {
  /** Plan B, with a clash of its own at revision 4. */
  const clashInB = async () => {
    vi.mocked(dmpsApi.get).mockImplementation(async (id) =>
      id === "dmp-2"
        ? ({ ...plan({ title: "Plan B" }, 2), dmp_id: "dmp-2", title: "Plan B" } as ServerDmp)
        : plan(base, 3),
    );
    await act(async () => {
      useDmpStore.getState().openDmp("dmp-2");
    });
    await vi.waitFor(() => expect(useDmpStore.getState().opening).toBe(false));
    vi.spyOn(dmpsApi, "saveDraft").mockRejectedValueOnce(theirSave({ title: "Theirs B" }, 4));
    await act(async () => {
      useDmpStore.getState().setField("dmp-2", "title", "Mine B");
      await useDmpStore.getState().flushDraft("dmp-2");
    });
  };

  it("another plan's clash isn't news about this one's: no stale notice, picks stay with their plan", async () => {
    await clashWith(() => useDmpStore.getState().setField("dmp-1", "title", "Mine"), { ...base, title: "Theirs" });
    await click(button("Keep mine", row("title")));

    // Still mounted while the editor moves to B, which has its own clash.
    await clashInB();
    expect(row("title").textContent).toContain("Theirs B");
    expect(text()).not.toContain("The saved values changed again");
    expect(button("Keep mine", row("title")).getAttribute("aria-pressed")).toBe("false");

    // And back to A: its own pick, still no notice.
    await act(async () => {
      useDmpStore.getState().openDmp("dmp-1");
    });
    await vi.waitFor(() => expect(useDmpStore.getState().opening).toBe(false));
    expect(row("title").textContent).toContain("Theirs");
    expect(row("title").textContent).not.toContain("Theirs B");
    expect(text()).not.toContain("The saved values changed again");
    expect(button("Keep mine", row("title")).getAttribute("aria-pressed")).toBe("true");
  });

  it("A's apply answering after the editor moved to B shows nothing on B's panel", async () => {
    await clashWith(() => useDmpStore.getState().setField("dmp-1", "title", "Mine"), { ...base, title: "Theirs" });
    await click(button("Keep mine", row("title")));
    let answer!: (err: unknown) => void;
    vi.mocked(dmpsApi.saveDraft).mockReturnValueOnce(
      new Promise((_, reject) => {
        answer = reject;
      }),
    );
    await click(button("Apply"));
    await clashInB();
    // B's panel isn't busy with A's apply: once B's clash has a pick,
    // B's Apply is ready.
    await click(button("Keep mine", row("title")));
    expect(button("Apply").disabled).toBe(false);

    // A's save fails (not a clash): A's notice, not B's.
    await act(async () => answer(new Error("offline")));
    expect(row("title").textContent).toContain("Theirs B");
    expect(text()).not.toContain("couldn't be saved");
    expect(container.querySelector('[role="status"]')).toBeNull();
  });

  it("control: an apply that lands while its plan is open says so as before", async () => {
    useToastStore.setState({ toasts: [] });
    await clashWith(() => useDmpStore.getState().setField("dmp-1", "title", "Mine"), { ...base, title: "Theirs" });
    await click(button("Keep mine", row("title")));
    vi.mocked(dmpsApi.saveDraft).mockResolvedValueOnce({ draft_revision: 8, draft: { ...base, title: "Mine" } } as never);
    await click(button("Apply"));
    await vi.waitFor(() =>
      expect(useToastStore.getState().toasts.map((t) => t.title)).toEqual(["Your choices are saved"]),
    );
  });

  it("A's apply landing after the editor moved to B: its notice names A (Phase 4)", async () => {
    useToastStore.setState({ toasts: [] });
    await clashWith(() => useDmpStore.getState().setField("dmp-1", "title", "Mine"), { ...base, title: "Theirs" });
    await click(button("Keep mine", row("title")));
    let answer!: (saved: unknown) => void;
    vi.mocked(dmpsApi.saveDraft).mockReturnValueOnce(
      new Promise((resolve) => {
        answer = resolve;
      }) as never,
    );
    await click(button("Apply"));
    await clashInB();
    await act(async () => answer({ draft_revision: 8, draft: { ...base, title: "Mine" } }));
    // A is named by its own copy's title: the one kept here.
    await vi.waitFor(() =>
      expect(useToastStore.getState().toasts.map((t) => t.title)).toContain("Your choices are saved \u2014 Mine"),
    );
    expect(useToastStore.getState().toasts.map((t) => t.title)).not.toContain("Your choices are saved");
  });
});
