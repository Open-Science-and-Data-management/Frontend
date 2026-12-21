import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as exporting from "@/api/exportDmp";
import { EditApprovedPlan } from "@/components/dmp/EditApprovedPlan";
import { ExportPanel } from "@/components/dmp/ExportPanel";
import { PlanChanges } from "@/components/dmp/PlanChanges";
import { VersionHistory } from "@/components/dmp/VersionHistory";
import { ReopenTasksPrompt } from "@/components/task/ReopenTasksPrompt";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { Toaster } from "@/components/ui/toast";
import { diffPlans, editTypeOf, majorTriggers } from "@/config/plan-diff";
import { useLocale, useLocaleStore } from "@/i18n";
import * as rda from "@/schemas/rda/mapper";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";
import type { DmpDraft } from "@/types/dmp";
import before_ from "./statusPartsEnglish.fixture.json";

/**
 * The parts of the status page that were still in English (export, version
 * history, tasks to reopen, what needs sign-off again) and what was left of
 * the editor's changes panel. In English every word is as before
 * (statusPartsEnglish.fixture.json, recorded from the code before this
 * change); in Thai every word of ours is Thai, in the same places. What's
 * exported, compared and restored is the same in both.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const RECORD = process.env.WRITE_STATUS_PARTS_FIXTURE === "1";
const before = before_ as Record<string, string[]>;

let host: HTMLDivElement;
let root: Root;

const seenIn = (top: Element) => {
  const out: string[] = [];
  const walk = (el: Element) => {
    for (const a of ["aria-label", "title", "placeholder"]) {
      const v = el.getAttribute(a);
      if (v) out.push(`${a}:${v}`);
    }
    let run = "";
    const flush = () => {
      const t = run.replace(/\s+/g, " ").trim();
      if (t) out.push(`text:${t}`);
      run = "";
    };
    el.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) run += node.textContent ?? "";
      else if (node instanceof Element) {
        flush();
        walk(node);
      }
    });
    flush();
  };
  walk(top);
  return out;
};
const dialog = () => document.body.querySelector('[role="dialog"]');
const seen = () => seenIn(dialog() ?? document.body);

/** The person's own words, and names that are the same in Thai. */
const DATA = [
  "Reef plan revised",
  "Reef plan",
  "reef-plan-madmp-v3.0.json",
  "reef-plan-rda-1.3.json",
  "Reef samples",
  "Back up raw files",
  "Share the data",
  "Prof. Mali Chaiyasit",
  "Committee chair",
  "Name the repository.",
  "maDMP v3.0",
  "RDA DMP Common Standard",
  "RDA 1.3",
  "GCWG-RDA",
  "DMP",
  "schema",
  "JSON",
];
const englishIn = (entry: string) => {
  let rest = entry.slice(entry.indexOf(":") + 1);
  for (const d of DATA) rest = rest.split(d).join(" ");
  return /[A-Za-z]{2,}/.test(rest);
};
const notThai = (entries: string[]) => entries.filter(englishIn);

const day = (n: number) => new Date(Date.UTC(2026, 0, n, 12));
const plan = (over: object = {}): DmpDraft =>
  ({
    project_id: "p1",
    title: "Reef plan",
    description: "Coral counts.",
    language: "eng",
    begin_date: day(1),
    end_date: day(31),
    ethical_issues_exist: false,
    contributor: [
      {
        contributor_id: "c1",
        name: "Aran",
        surname: "Chai",
        role: "PI",
        email: "aran@example.org",
        is_contact: true,
      },
    ],
    cost: [],
    dataset: [
      {
        dataset_id: "d1",
        type: "raw",
        title: "Reef samples",
        status: "planned",
        access: "shared",
        personal_data: "no",
        sensitive_data: "no",
        protection_level: "Protected A",
        security_classification_level: "restricted",
        keyword: [],
        domain: "generic",
        domain_metadata: {},
        preservation: { doi_requested: false },
        distribution: [],
        schema_fields: [],
      },
    ],
    schema_version: "v3.0",
    ...over,
  }) as unknown as DmpDraft;
const minorEdit = () => plan({ title: "Reef plan revised" });
const majorEdit = () => plan({ end_date: day(20) });

const version = (number: number, over: object = {}) => ({
  number,
  status: "approved",
  edit_type: "major",
  changes: [],
  snapshot: plan(),
  minor_edits: [],
  created_at: day(number),
  decided_at: day(number + 1),
  ...over,
});
const waiting = (number: number, over: object = {}) =>
  version(number, { status: "pending", decided_at: undefined, ...over });
const sentBack = (number: number, over: object = {}) =>
  version(number, {
    status: "rejected",
    note: "Name the repository.",
    ...over,
  });
const load = (
  versions: ReturnType<typeof version>[],
  active: number | undefined,
  over: object = {},
) =>
  useDmpStore.setState({
    openDmpId: "dmp-1",
    status: "approved",
    draft: plan(),
    restoredFrom: null,
    dmps: [
      {
        dmp_id: "dmp-1",
        title: "Reef plan",
        status: "approved",
        plan_mode: "institutional",
        created_at: day(1),
        updated_at: day(2),
        versions,
        active_version: active,
      },
    ],
    ...over,
  } as never);

/** As App does: all of it is drawn again when the language changes. */
const Shell = ({ make }: { make: () => React.ReactElement }) => {
  useLocale();
  return (
    <Routes>
      <Route path="/dmp/:dmpId/status" element={make()} />
      <Route path="*" element={null} />
    </Routes>
  );
};
const show = (make: () => React.ReactElement) =>
  act(async () =>
    root.render(
      <ConfirmProvider>
        <MemoryRouter initialEntries={["/dmp/dmp-1/status"]}>
          <Shell make={make} />
        </MemoryRouter>
        <Toaster />
      </ConfirmProvider>,
    ),
  );
const click = (el: Element | null | undefined) =>
  act(async () => {
    expect(el).toBeTruthy();
    (el as HTMLElement).click();
  });
const buttons = (top: Element = host) => [...top.querySelectorAll("button")];

const offer = (count: number) =>
  useTaskStore.setState({
    reopenFromOffer: vi.fn(async (_id: string, ids: string[]) => ids.length),
    reopenOffers: [
      {
        offer_id: "o1",
        dmp_id: "dmp-1",
        created_at: day(3),
        items: [
          {
            task_id: "t1",
            title: "Back up raw files",
            output_title: "Reef samples",
            restore_to: "in_progress",
            relink_to: "d1",
            relinked: false,
          },
          {
            task_id: "t2",
            title: "Share the data",
            output_title: "Reef samples",
            restore_to: "todo",
            relink_to: "d1",
            relinked: true,
          },
        ].slice(0, count),
      },
    ],
  } as never);
const history = () => [
  version(1),
  sentBack(2, { changes: [{}, {}] }),
  version(3, {
    edit_type: "minor",
    changes: [{}],
    approver: { name: "Prof. Mali Chaiyasit", position: "Committee chair" },
    minor_edits: [{}],
    restored_from: 1,
  }),
  waiting(4, { minor_edits: [{}, {}] }),
];
const Panel = () => <PlanChanges />;

const states: Record<string, () => Promise<void>> = {
  "export, plan not finished": async () => {
    load([], undefined, { draft: { title: "Reef plan" } });
    await show(() => <ExportPanel />);
  },
  "export, before any version": async () => {
    load([], undefined);
    await show(() => <ExportPanel />);
  },
  "export, a version in force and edits since": async () => {
    load([version(1)], 1, { draft: minorEdit() });
    await show(() => <ExportPanel />);
  },
  "export, a version in force and one waiting": async () => {
    load([version(1), waiting(2)], 1, { draft: majorEdit() });
    await show(() => <ExportPanel />);
  },
  "export, done": async () => {
    await states["export, before any version"]();
    vi.spyOn(exporting, "downloadJson").mockReturnValue();
    await click(buttons()[0]);
  },
  "export, couldn't be converted": async () => {
    await states["export, before any version"]();
    vi.spyOn(console, "error").mockReturnValue();
    vi.spyOn(rda, "mapFormToRda").mockImplementation(() => {
      throw new Error("x");
    });
    await click(buttons()[1]);
  },
  "versions, each kind": async () => {
    load(history() as never, 3);
    await show(() => <VersionHistory />);
  },
  "dialog, restoring an earlier version": async () => {
    await states["versions, each kind"]();
    await click(buttons().at(-1));
  },
  "dialog, restoring one sent back": async () => {
    await states["versions, each kind"]();
    await click(buttons()[0]);
  },
  "versions, one restored": async () => {
    useDmpStore.setState({ restoreVersion: vi.fn(async () => true) } as never);
    await states["versions, each kind"]();
    await click(buttons().at(-1));
    await click(buttons(dialog()!).at(-1));
  },
  "tasks to reopen, none chosen": async () => {
    load([version(1)], 1);
    offer(2);
    await show(() => <ReopenTasksPrompt />);
  },
  "tasks to reopen, both chosen": async () => {
    await states["tasks to reopen, none chosen"]();
    for (const box of [...host.querySelectorAll("input")]) await click(box);
  },
  "tasks reopened, two": async () => {
    await states["tasks to reopen, both chosen"]();
    await click(buttons()[0]);
  },
  "tasks reopened, one": async () => {
    await states["tasks to reopen, none chosen"]();
    await click(host.querySelector("input"));
    await click(buttons()[0]);
  },
  "changes, the first version sent back": async () => {
    load([sentBack(1)], undefined);
    await show(Panel);
  },
  "changes, none; what needs sign-off": async () => {
    load([version(1)], 1);
    await show(Panel);
  },
  "changes, a minor one": async () => {
    load([version(1)], 1, { draft: minorEdit() });
    await show(Panel);
  },
  "changes, a major one while a version waits": async () => {
    load([version(1), waiting(2)], 1, { draft: majorEdit() });
    await show(Panel);
  },
  "changes, a later version sent back": async () => {
    load([version(1), sentBack(2)], 1, { draft: majorEdit() });
    await show(Panel);
  },
  "changes, a later version sent back with no note": async () => {
    load([version(1), sentBack(2, { note: undefined })], 1);
    await show(Panel);
  },
  "changes, restoring a version": async () => {
    load([version(1), version(2)], 2, { draft: majorEdit(), restoredFrom: 1 });
    await show(Panel);
  },
  "editing a plan in force, by the committee": async () => {
    load([version(1)], 1);
    await show(() => <EditApprovedPlan activeVersion={1} bySelf={false} />);
  },
  "editing a plan in force, by oneself": async () => {
    load([version(1)], 1);
    await show(() => <EditApprovedPlan activeVersion={1} bySelf />);
  },
};

const real = {
  dmp: useDmpStore.getState(),
  task: useTaskStore.getState(),
};
beforeEach(() => {
  localStorage.clear();
  useLocaleStore.setState({ locale: "en" });
  useProjectStore.setState({ projects: [] } as never);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
  useLocaleStore.setState({ locale: "en" });
  useToastStore.setState({ toasts: [] });
  useDmpStore.setState(real.dmp, true);
  useTaskStore.setState(real.task, true);
  vi.restoreAllMocks();
});

/** What each format exports for the plan in force, with its file name. */
const exported = () => {
  load(
    [
      version(1, {
        approver: { name: "Prof. Mali Chaiyasit", position: "Committee chair" },
      }),
    ],
    1,
  );
  const { draft, status, dmps } = useDmpStore.getState();
  return (["madmp", "rda"] as const).flatMap((format) => {
    const result = exporting.buildExport(format, {
      draft,
      status,
      record: dmps[0],
      dmpId: "dmp-1",
      planMode: "institutional",
      projectName: "Reef",
    });
    if (!result.ok) throw new Error(result.reason);
    return [result.filename, result.json];
  });
};

const recorded: Record<string, string[]> = {};
describe("in English, every word as before", () => {
  for (const [state, reach] of Object.entries(states))
    it(state, async () => {
      await reach();
      if (state.startsWith("dialog")) expect(dialog()).not.toBeNull();
      expect(seen().length).toBeGreaterThan(0);
      if (RECORD) recorded[state] = seen();
      else expect(seen()).toEqual(before[state]);
    });
  if (RECORD)
    it("(recording)", () => {
      recorded["(exported files)"] = exported();
      recorded["(what needs sign-off)"] = majorTriggers();
      fs.writeFileSync(
        path.join(
          process.cwd(),
          "src/pages/status/statusPartsEnglish.fixture.json",
        ),
        JSON.stringify(recorded, null, 2) + "\n",
      );
    });
});

describe("in Thai, every word of ours in Thai, in the same places", () => {
  for (const [state, reach] of Object.entries(states)) {
    it(state, async () => {
      useLocaleStore.setState({ locale: "th" });
      await reach();
      expect(notThai(seen())).toEqual([]);
      expect(seen()).toHaveLength(before[state].length);
    });

    // A dialog's words, and a restored version's notice, are put together
    // when they're asked for (accepted): they don't follow.
    if (!state.startsWith("dialog") && state !== "versions, one restored")
      it(`${state}: follows a change of language`, async () => {
        await reach();
        act(() => useLocaleStore.getState().setLocale("th"));
        expect(notThai(seen())).toEqual([]);
        act(() => useLocaleStore.getState().setLocale("en"));
        expect(seen()).toEqual(before[state]);
      });
  }
});

describe("the restore dialog, whole, in Thai", () => {
  beforeEach(() => useLocaleStore.setState({ locale: "th" }));

  it("an earlier version: title, close, what happens, both buttons", async () => {
    await states["dialog, restoring an earlier version"]();
    expect(seen()).toEqual([
      "text:กู้คืนฉบับที่ 1 หรือไม่",
      "aria-label:ปิด",
      "text:เนื้อหาของฉบับนี้จะแทนที่ร่างที่คุณกำลังทำ ถ้าต่างจากฉบับที่ 3 ในส่วนที่ต้องขออนุมัติ จะกลับไปขออนุมัติเหมือนการเปลี่ยนแปลงอื่น การแก้ไขที่ยังไม่ได้ส่งจะถูกแทนที่",
      "text:เก็บไว้",
      "text:กู้คืนฉบับที่ 1",
    ]);
  });

  it("one sent back: says so", async () => {
    await states["dialog, restoring one sent back"]();
    expect(seen()).toEqual([
      "text:กู้คืนฉบับที่ 2 หรือไม่",
      "aria-label:ปิด",
      "text:การเปลี่ยนแปลงของฉบับนี้จะกลับมาในหน้าแก้ไขเพื่อให้คุณแก้แล้วส่งอีกครั้ง ระหว่างนี้ฉบับที่ 3 ยังมีผลบังคับใช้ การแก้ไขที่ยังไม่ได้ส่งจะถูกแทนที่",
      "text:เก็บไว้",
      "text:กู้คืนฉบับที่ 2",
    ]);
  });

  it("keeping restores nothing; confirming restores that version of that plan", async () => {
    const restoreVersion = vi.fn(async () => true);
    useDmpStore.setState({ restoreVersion } as never);
    await states["versions, each kind"]();
    const press = async (name: string) =>
      click(buttons(dialog()!).find((b) => b.textContent === name));
    await click(buttons().at(-1));
    await press("เก็บไว้");
    expect(restoreVersion).not.toHaveBeenCalled();
    await click(buttons().at(-1));
    await press("กู้คืนฉบับที่ 1");
    expect(restoreVersion.mock.calls).toEqual([["dmp-1", 1]]);
  });

  it("only versions neither in force nor waiting can be restored", async () => {
    await states["versions, each kind"]();
    expect(
      [...host.querySelectorAll("li")].map((li) =>
        Boolean(li.querySelector("button")),
      ),
    ).toEqual([false, false, true, true]); // 4 waiting, 3 in force, 2, 1
  });
});

describe("the same in either language", () => {
  const locales = ["en", "th"] as const;

  it.each(locales)("the exported files and their names, in %s", (locale) => {
    useLocaleStore.setState({ locale });
    expect(exported()).toEqual(before["(exported files)"]);
  });

  it.each(locales)(
    "the changes found, their stored labels and kind, in %s",
    (locale) => {
      useLocaleStore.setState({ locale });
      expect(
        diffPlans(plan(), minorEdit()).map((c) => [c.label, c.edit_type]),
      ).toEqual([["Title", "minor"]]);
      expect(
        diffPlans(plan(), majorEdit()).map((c) => [c.label, c.edit_type]),
      ).toEqual([["End date", "major"]]);
      expect(editTypeOf(diffPlans(plan(), minorEdit()))).toBe("minor");
      expect(editTypeOf(diffPlans(plan(), majorEdit()))).toBe("major");
    },
  );

  it("what needs sign-off: the same edits, in the same order", () => {
    expect(majorTriggers()).toEqual(before["(what needs sign-off)"]);
    useLocaleStore.setState({ locale: "th" });
    expect(majorTriggers()).toEqual([
      "วันเริ่มต้น",
      "วันสิ้นสุด",
      "ประเด็นจริยธรรม",
      "ข้อพิจารณาเกี่ยวกับชนพื้นเมือง",
      "การเข้าถึงของผลผลิตงานวิจัย",
      "ข้อมูลส่วนบุคคลของผลผลิตงานวิจัย",
      "แผนจัดการข้อมูลส่วนบุคคลของผลผลิตงานวิจัย",
      "ระดับการคุ้มครองของผลผลิตงานวิจัย",
      "ระดับชั้นความลับของผลผลิตงานวิจัย",
      "คลังข้อมูลของผลผลิตงานวิจัย",
      "ระยะเวลาเก็บรักษาของผลผลิตงานวิจัย",
      "สัญญาอนุญาตของผลผลิตงานวิจัย",
      "การเพิ่มหรือลบผลผลิตงานวิจัย",
      "การเปลี่ยนแปลงใด ๆ เกี่ยวกับผู้ร่วมโครงการ",
    ]);
  });

  it.each(locales)(
    "a plan not finished isn't exported, in %s",
    async (locale) => {
      useLocaleStore.setState({ locale });
      await states["export, plan not finished"]();
      expect(buttons().every((b) => b.disabled)).toBe(true);
      const { draft, status } = useDmpStore.getState();
      const result = exporting.buildExport("rda", {
        draft,
        status,
        dmpId: "dmp-1",
        planMode: "institutional",
      });
      expect(result.ok).toBe(false);
    },
  );

  it("the tasks chosen are the ones reopened", async () => {
    useLocaleStore.setState({ locale: "th" });
    await states["tasks to reopen, none chosen"]();
    await click(host.querySelectorAll("input")[1]);
    await click(buttons()[0]);
    expect(
      vi.mocked(useTaskStore.getState().reopenFromOffer).mock.calls,
    ).toEqual([["o1", ["t2"]]]);
  });
});
