import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DccAnswer } from "@/config/dcc/types";
import type { WritePlan } from "@/config/dcc/writes";
import type { DmpDraft } from "@/types/dmp";

vi.mock("@/api/dccApi", () => ({
  dccApi: {
    load: vi.fn(),
    save: vi.fn(),
    clear: vi.fn(),
    currentMode: vi.fn(),
    suggest: vi.fn(),
  },
}));

import { dccApi } from "@/api/dccApi";
import { useAuthStore } from "@/store/authStore";
import { useDmpStore } from "@/store/dmpStore";
import { isDccEditable, useDccStore } from "./dccStore";

const load = vi.mocked(dccApi.load);
const save = vi.mocked(dccApi.save);
const clear = vi.mocked(dccApi.clear);
const currentMode = vi.mocked(dccApi.currentMode);

const CC_BY = "https://creativecommons.org/licenses/by/4.0/";

const answer = (item_id: string, option = "a"): DccAnswer => ({
  item_id,
  status: "answered",
  option_ids: [option],
  answered_by: "user-1",
  answered_at: "2026-12-13T00:00:00Z",
});

const draftWith = (extra: Record<string, unknown> = {}) =>
  ({
    dataset: [
      {
        dataset_id: "ds1",
        title: "d",
        preservation: { repository: "keep-me" },
        distribution: [{ distribution_id: "f1", title: "f" }],
      },
    ],
    ...extra,
  }) as unknown as DmpDraft;

const setPlan = (
  draft: DmpDraft,
  status: "draft" | "pending" | "approved" = "draft",
) => {
  useDmpStore.setState({ draft, openDmpId: "p1", status });
};

const dataset = () =>
  (useDmpStore.getState().draft as unknown as { dataset: Record<string, unknown>[] })
    .dataset;

beforeEach(() => {
  vi.restoreAllMocks();
  load.mockReset();
  save.mockReset();
  clear.mockReset();
  currentMode.mockReset();
  currentMode.mockReturnValue("local");
  save.mockImplementation(async (_id, a) => a);
  clear.mockResolvedValue(undefined);
  useAuthStore.setState({ userId: "user-1" });
  useDccStore.setState({
    dmpId: "p1",
    mode: "local",
    answers: {},
    suggestions: {},
    status: "ready",
    freshFromAnalysis: false,
  });
  setPlan(draftWith());
});

const confirmYes = vi.fn(async () => true);

describe("dccStore", () => {
  it("choose writes through dmpStore actions and saves the answer", async () => {
    const update = vi.spyOn(useDmpStore.getState(), "updateDataset");
    const setField = vi.spyOn(useDmpStore.getState(), "setField");
    const setStateSpy = vi.spyOn(useDmpStore, "setState");

    const r = await useDccStore.getState().choose("4.4", ["a"], {
      datasetIds: ["ds1"],
      confirm: confirmYes,
    });
    expect(r).toBe("saved");
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0][0]).toBe("p1");
    expect(update.mock.calls[0][1]).toBe("ds1");
    expect(dataset()[0].preservation).toEqual({ repository: "keep-me" });
    expect((dataset()[0].distribution as { license: string }[])[0].license).toBe(CC_BY);

    const r2 = await useDccStore.getState().choose("4.1", ["a"], { confirm: confirmYes });
    expect(r2).toBe("saved");
    expect(setField).toHaveBeenCalledWith("p1", "ethical_issues_exist", true);
    expect(setStateSpy).not.toHaveBeenCalled();

    expect(save).toHaveBeenCalledWith(
      "p1",
      expect.objectContaining({
        item_id: "4.4",
        status: "answered",
        option_ids: ["a"],
        dataset_ids: ["ds1"],
        answered_by: "user-1",
      }),
    );
    expect(useDccStore.getState().answers["4.4"].option_ids).toEqual(["a"]);
  });

  it("patches preservation without losing other preservation fields", async () => {
    await useDccStore.getState().choose("6.3", ["a"], { confirm: confirmYes });
    const p = dataset()[0].preservation as Record<string, unknown>;
    expect(p.repository).toBe("keep-me");
    expect(typeof p.statement).toBe("string");
  });

  it("writes to datasets without an id by index through setField", async () => {
    setPlan({ dataset: [{ title: "d", distribution: [{ title: "f" }] }] } as unknown as DmpDraft);
    const update = vi.spyOn(useDmpStore.getState(), "updateDataset");
    const setField = vi.spyOn(useDmpStore.getState(), "setField");
    await useDccStore.getState().choose("4.4", ["a"], { confirm: confirmYes });
    expect(update).not.toHaveBeenCalled();
    expect(setField).toHaveBeenCalledWith("p1", "dataset", expect.any(Array));
    expect((dataset()[0].distribution as { license: string }[])[0].license).toBe(CC_BY);
  });

  it("choose returns cancelled and writes nothing when confirm resolves false", async () => {
    setPlan(draftWith({ ethical_issues_exist: false }));
    const setField = vi.spyOn(useDmpStore.getState(), "setField");
    const update = vi.spyOn(useDmpStore.getState(), "updateDataset");
    const confirm = vi.fn(async () => false);
    const r = await useDccStore.getState().choose("4.1", ["a"], { confirm });
    expect(r).toBe("cancelled");
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(setField).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    expect(useDccStore.getState().answers["4.1"]).toBeUndefined();
  });

  it("answerOther, skip and clear never touch the draft", async () => {
    const setField = vi.spyOn(useDmpStore.getState(), "setField");
    const update = vi.spyOn(useDmpStore.getState(), "updateDataset");
    const before = useDmpStore.getState().draft;
    await useDccStore.getState().answerOther("4.4", "my own license");
    expect(useDccStore.getState().answers["4.4"]).toMatchObject({
      status: "answered",
      option_ids: [],
      other_text: "my own license",
    });
    await useDccStore.getState().skip("4.1");
    expect(useDccStore.getState().answers["4.1"].status).toBe("skipped");
    await useDccStore.getState().clear("4.4");
    expect(useDccStore.getState().answers["4.4"]).toBeUndefined();
    expect(clear).toHaveBeenCalledWith("p1", "4.4");
    expect(setField).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(useDmpStore.getState().draft).toBe(before);
  });

  it("choose saves an AI option id the registry doesn't know, writing nothing", async () => {
    const setField = vi.spyOn(useDmpStore.getState(), "setField");
    const update = vi.spyOn(useDmpStore.getState(), "updateDataset");
    const confirm = vi.fn(async () => true);
    const before = useDmpStore.getState().draft;
    const r = await useDccStore.getState().choose("3.1", ["ai-1", "a"], { confirm });
    expect(r).toBe("saved");
    expect(confirm).not.toHaveBeenCalled();
    expect(setField).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(useDmpStore.getState().draft).toBe(before);
    expect(useDccStore.getState().answers["3.1"].option_ids).toEqual(["ai-1", "a"]);
  });

  it("takes the mode from dccApi after save and clear", async () => {
    currentMode.mockReturnValue("memory");
    await useDccStore.getState().skip("4.1");
    expect(useDccStore.getState().mode).toBe("memory");
    currentMode.mockReturnValue("local");
    await useDccStore.getState().clear("4.1");
    expect(useDccStore.getState().mode).toBe("local");
  });

  it("confirmItem saves an answered item with no options", async () => {
    await useDccStore.getState().confirmItem("4.1");
    expect(useDccStore.getState().answers["4.1"]).toMatchObject({
      status: "answered",
      option_ids: [],
    });
  });

  it("load for a different dmp replaces the answers", async () => {
    useDccStore.setState({ answers: { "4.1": answer("4.1") } });
    let resolve!: (v: Awaited<ReturnType<typeof dccApi.load>>) => void;
    load.mockReturnValue(new Promise((r) => (resolve = r)));
    const p = useDccStore.getState().load("p2");
    // the old plan's answers are gone while the new load is in flight
    expect(useDccStore.getState().answers).toEqual({});
    expect(useDccStore.getState().status).toBe("loading");
    resolve({ answers: [answer("5.1")], suggestions: [], mode: "local" });
    await p;
    const s = useDccStore.getState();
    expect(s.dmpId).toBe("p2");
    expect(Object.keys(s.answers)).toEqual(["5.1"]);
    expect(s.status).toBe("ready");
    expect(s.mode).toBe("local");
  });

  it("ignores an older load that resolves after a newer one started", async () => {
    const resolvers: Record<string, (v: Awaited<ReturnType<typeof dccApi.load>>) => void> = {};
    load.mockImplementation((id) => new Promise((r) => (resolvers[id] = r)));
    const a = useDccStore.getState().load("p2");
    const b = useDccStore.getState().load("p3");
    resolvers.p3({ answers: [answer("1.1")], suggestions: [], mode: "local" });
    await b;
    resolvers.p2({ answers: [answer("2.2")], suggestions: [], mode: "server" });
    await a;
    const s = useDccStore.getState();
    expect(s.dmpId).toBe("p3");
    expect(Object.keys(s.answers)).toEqual(["1.1"]);
    expect(s.mode).toBe("local");
  });

  it("sets status error when load fails", async () => {
    load.mockRejectedValue(new Error("boom"));
    await useDccStore.getState().load("p2");
    expect(useDccStore.getState().status).toBe("error");
  });

  it("refuses to write when the plan is pending", async () => {
    expect(isDccEditable("pending")).toBe(false);
    expect(isDccEditable("draft")).toBe(true);
    setPlan(draftWith(), "pending");
    const setField = vi.spyOn(useDmpStore.getState(), "setField");
    const update = vi.spyOn(useDmpStore.getState(), "updateDataset");
    const confirm = vi.fn(async () => true);
    const r = await useDccStore.getState().choose("4.4", ["a"], { confirm });
    expect(r).toBe("cancelled");
    expect(confirm).not.toHaveBeenCalled();
    await useDccStore.getState().skip("4.1");
    await useDccStore.getState().answerOther("4.1", "x");
    await useDccStore.getState().confirmItem("4.1");
    await useDccStore.getState().clear("4.1");
    expect(setField).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
  });

  it("reapplyAll writes every saved answer's option again", async () => {
    useDccStore.setState({
      answers: {
        "4.4": { ...answer("4.4"), dataset_ids: ["ds1"] },
        "4.1": answer("4.1"),
        "4.2": { ...answer("4.2"), status: "skipped", option_ids: [] },
      },
    });
    await useDccStore.getState().reapplyAll(confirmYes);
    expect((dataset()[0].distribution as { license: string }[])[0].license).toBe(CC_BY);
    expect(
      (useDmpStore.getState().draft as unknown as Record<string, unknown>).ethical_issues_exist,
    ).toBe(true);
  });

  it("does nothing when the plan store holds a different plan", async () => {
    useDmpStore.setState({ openDmpId: "other" });
    const setField = vi.spyOn(useDmpStore.getState(), "setField");
    const update = vi.spyOn(useDmpStore.getState(), "updateDataset");
    const confirm = vi.fn(async () => true);
    expect(await useDccStore.getState().choose("4.4", ["a"], { confirm })).toBe("cancelled");
    expect(confirm).not.toHaveBeenCalled();
    await useDccStore.getState().skip("4.1");
    await useDccStore.getState().answerOther("4.1", "x");
    await useDccStore.getState().confirmItem("4.1");
    await useDccStore.getState().clear("4.1");
    useDccStore.setState({ answers: { "4.4": answer("4.4") } });
    expect(await useDccStore.getState().reapplyAll(confirm)).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
    expect(setField).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
  });

  it("choose returns error when saving fails, keeping the draft write", async () => {
    save.mockRejectedValue(new Error("down"));
    const r = await useDccStore.getState().choose("4.1", ["a"], { confirm: confirmYes });
    expect(r).toBe("error");
    expect(
      (useDmpStore.getState().draft as unknown as Record<string, unknown>).ethical_issues_exist,
    ).toBe(true);
    expect(useDccStore.getState().answers["4.1"]).toBeUndefined();
  });

  // Audit F-5: the answer is saved, for the plan it was given on. Changed
  // from "cancelled" with the person's approval: the result says what
  // happened to the answer, not whether this screen still shows it.
  it("choose returns saved when the plan changed during the save: kept for its plan, not shown on the other", async () => {
    let finish!: (a: DccAnswer) => void;
    save.mockImplementation(() => new Promise((r) => (finish = r)));
    const p = useDccStore.getState().choose("4.1", ["a"], { confirm: confirmYes });
    await vi.waitFor(() => expect(save).toHaveBeenCalled());
    useDccStore.setState({ dmpId: "p2", answers: {} });
    finish(answer("4.1"));
    expect(await p).toBe("saved");
    // Saved for p1, the plan it was given on...
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0]).toBe("p1");
    expect(save.mock.calls[0][1]).toMatchObject({ item_id: "4.1", option_ids: ["a"] });
    // ...and p2's checklist is untouched.
    expect(useDccStore.getState().dmpId).toBe("p2");
    expect(useDccStore.getState().answers).toEqual({});
  });

  it("reapplyAll stops at the first cancelled confirm", async () => {
    setPlan(draftWith({ ethical_issues_exist: false }));
    useDccStore.setState({
      answers: {
        "4.1": answer("4.1"),
        "4.4": { ...answer("4.4"), dataset_ids: ["ds1"] },
      },
    });
    const setField = vi.spyOn(useDmpStore.getState(), "setField");
    const update = vi.spyOn(useDmpStore.getState(), "updateDataset");
    const confirm = vi.fn(async () => false);
    expect(await useDccStore.getState().reapplyAll(confirm)).toBe(false);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(setField).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("reapplyAll returns true when every answer was applied", async () => {
    useDccStore.setState({ answers: { "4.1": answer("4.1") } });
    expect(await useDccStore.getState().reapplyAll(confirmYes)).toBe(true);
  });

  it("asks to confirm a major-trigger write only when a version is in force", async () => {
    const confirm = vi.fn(async (_plan: WritePlan) => true);
    const active = vi.spyOn(useDmpStore.getState(), "activeVersion");

    active.mockReturnValue(undefined);
    await useDccStore.getState().choose("7.1", ["a"], { confirm });
    expect(confirm).not.toHaveBeenCalled();

    setPlan(draftWith());
    vi.spyOn(useDmpStore.getState(), "activeVersion").mockReturnValue({
      number: 1,
    } as unknown as ReturnType<ReturnType<typeof useDmpStore.getState>["activeVersion"]>);
    await useDccStore.getState().choose("7.1", ["a"], { confirm });
    expect(confirm).toHaveBeenCalledTimes(1);
    const plan = confirm.mock.calls[0][0];
    expect(plan.majorTrigger).toBe(true);
    expect(plan.conflicts).toHaveLength(0);
  });
});

describe("setSuggestions", () => {
  it("keys suggestions by item id and replaces the old set", () => {
    useDccStore.getState().setSuggestions([{ item_id: "7.1" }, { item_id: "4.1" }]);
    expect(Object.keys(useDccStore.getState().suggestions).sort()).toEqual(["4.1", "7.1"]);
    useDccStore.getState().setSuggestions([{ item_id: "2.1" }]);
    expect(Object.keys(useDccStore.getState().suggestions)).toEqual(["2.1"]);
  });
});
