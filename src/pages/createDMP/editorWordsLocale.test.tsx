import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { ContributorList } from "@/components/dmp/ContributorList";
import { CostList } from "@/components/dmp/CostList";
import { DatasetCard } from "@/components/dmp/DatasetCard";
import { DmpReview } from "@/components/dmp/DmpReview";
import { PlanChanges } from "@/components/dmp/PlanChanges";
import { VersionHistory } from "@/components/dmp/VersionHistory";
import { FileList } from "@/components/file/FileList";
import { CreateProjectDialog } from "@/components/project/CreateProjectDialog";
import { TaskCard } from "@/components/task/TaskCard";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ConfirmProvider, useConfirm } from "@/components/ui/confirm-provider";
import { Stepper } from "@/components/ui/stepper";
import { Toaster } from "@/components/ui/toast";
import { useLocale, useLocaleStore } from "@/i18n";
import { Notifications } from "@/pages/notifications/Notifications";
import { ReviewSubmit } from "@/pages/createDMP/ReviewSubmit";
import { domainProfiles } from "@/schemas/dataset/domain-profiles";
import { CURRENCY_CODES } from "@/schemas/shared";
import {
  PROTECTION_LEVELS,
  PROTECTION_LEVEL_HINTS,
  SECURITY_CLASSIFICATION_LEVELS,
} from "@/schemas/madmp/vocabularies";
import { useDmpStore } from "@/store/dmpStore";
import { useNotificationStore } from "@/store/notificationStore";
import { useProjectStore } from "@/store/projectStore";
import { useToastStore } from "@/store/toastStore";
import type { Dataset } from "@/types/dataset";
import type { Task } from "@/types/task";
import englishBefore from "./editorWordsEnglish.fixture.json";

/**
 * Words the editor and shared parts still said in English on screens that
 * are otherwise localized. In English every word is as before
 * (editorWordsEnglish.fixture.json, recorded from the code before this
 * change); in Thai every word of ours is Thai, in the same places.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const RECORD = process.env.WRITE_EDITOR_WORDS_FIXTURE === "1";

let host: HTMLDivElement;
let root: Root;

const seenIn = (top: Element) => {
  const out: string[] = [];
  const walk = (el: Element) => {
    if (el.tagName === "SCRIPT" || el.tagName === "STYLE") return;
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
/** The dialog when one is open: what's behind it has its own states. */
const seen = () => seenIn(dialog() ?? document.body);

/** Every word of the domain profiles: research terms, not localized yet. */
const profileWords = Object.values(domainProfiles).flatMap((p) => [
  p.label,
  p.description,
  ...p.fields.flatMap((f) => [f.label, f.help ?? "", ...(f.options ?? [])]),
]);
const DATA = [
  ...profileWords,
  ...PROTECTION_LEVELS,
  ...Object.values(PROTECTION_LEVEL_HINTS),
  ...SECURITY_CLASSIFICATION_LEVELS,
  ...CURRENCY_CODES,
  "Reef samples",
  "Reef code",
  "Reef lab storage",
  "Reef repository",
  "Kept for ten years.",
  "coral",
  "depth",
  "float",
  "Metres",
  "Standard",
  "Boat hire",
  "Dr. Aran Chai",
  "Aran",
  "Chai",
  "Marine biologist",
  "aran@example.org",
  "Saved plan",
  "https://example.org/code",
  "https://…",
  "name@university.edu",
  "GCWG-RDA maDMP v3.0",
  "Thai DMP",
  "DMP-Researcher",
  // The same in Thai: a key, a type name, a technical word.
  "Enter",
  "string",
  "schema",
]
  .filter(Boolean)
  .sort((x, y) => y.length - x.length);
/** Named so it can't hide anything else: the AI button on a field. */
const OUTSIDE: [RegExp, string][] = [
  [
    /^aria-label:(Regenerate|Polish the wording of) .* with AI$/,
    "regenerate-popover.tsx",
  ],
];
const englishIn = (entry: string) => {
  if (OUTSIDE.some(([pattern]) => pattern.test(entry))) return false;
  let rest = entry.slice(entry.indexOf(":") + 1);
  for (const d of DATA) rest = rest.split(d).join(" ");
  return /[A-Za-z]{2,}/.test(rest.replace(/\b[A-Z]{2,}\b/g, " "));
};
const notThai = (entries: string[]) => entries.filter(englishIn);

/** As App does: the whole tree is drawn again when the language changes. */
const Shell = ({ make }: { make: () => React.ReactElement }) => {
  useLocale();
  return (
    <Routes>
      <Route path="/dmp/:dmpId/edit" element={make()} />
    </Routes>
  );
};
const show = (make: () => React.ReactElement) =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={["/dmp/dmp-1/edit"]}>
            <Shell make={make} />
          </MemoryRouter>
        </ConfirmProvider>
      </HelmetProvider>,
    ),
  );
const click = (el: Element | null | undefined) =>
  act(async () => {
    (el as HTMLElement).click();
  });
/** The trash icon, by its lid (its class name is replaced by its size). */
const TRASH = 'path[d="M3 6h18"]';
/** The remove button, by its icon: it's called differently per language. */
const clickRemove = () =>
  click([...host.querySelectorAll(TRASH)].at(-1)?.closest("button"));
const choose = (select: HTMLSelectElement, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      "value",
    )!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });

const dataset = (over: object = {}): Dataset =>
  ({
    dataset_id: "d1",
    type: "raw",
    title: "Reef samples",
    description: "",
    status: "planned",
    access: "open",
    personal_data: "no",
    sensitive_data: "yes",
    keyword: ["coral"],
    domain: "generic",
    domain_metadata: {},
    protection_level: "Standard",
    security_classification_level: "Standard",
    preservation: { doi_requested: false, statement: "Kept for ten years." },
    distribution: [],
    schema_fields: [{ name: "depth", type: "float", description: "Metres" }],
    ...over,
  }) as unknown as Dataset;
const software = () =>
  dataset({
    dataset_id: "d2",
    type: "software",
    title: "Reef code",
    status: "shared",
    access: "closed",
    personal_data: "unknown",
    repository_url: "https://example.org/code",
    keyword: [],
  });
/** The domain, and a field of it that's filled in. */
const special = Object.values(domainProfiles).find(
  (p) => p.key !== "generic" && p.fields.length > 0,
)!;
const inDomain = () =>
  dataset({
    domain: special.key,
    domain_metadata: { [special.fields[0].key]: "coral" },
  });
const costs = [
  { cost_id: "c1", title: "Boat hire", value: 1200, currency_code: "THB" },
  { cost_id: "c2", title: "", value: 300, currency_code: "THB" },
];
const people = [
  {
    contributor_id: "p1",
    title: "Dr.",
    name: "Aran",
    surname: "Chai",
    role: "Marine biologist",
    email: "aran@example.org",
    is_contact: true,
  },
  { contributor_id: "p2", name: "", surname: "", role: "" },
];
const draft = (over: object) =>
  useDmpStore.setState({
    openDmpId: "dmp-1",
    draft: { title: "Saved plan", ...over },
  } as never);
const inForce = () => {
  const snapshot = { title: "Saved plan" };
  const record = {
    dmp_id: "dmp-1",
    title: "Saved plan",
    status: "approved",
    plan_mode: "institutional",
    active_version: 2,
    created_at: new Date(2026, 0, 1),
    updated_at: new Date(2026, 0, 1),
    versions: [1, 2].map((number) => ({
      number,
      status: "approved",
      edit_type: "major",
      changes: [],
      snapshot,
      minor_edits: [],
      created_at: new Date(2026, 0, number),
    })),
    draft: snapshot,
  };
  useDmpStore.setState({
    dmps: [record],
    openDmpId: "dmp-1",
    draft: { title: "Another title" },
  } as never);
};
const task = (over: object = {}) =>
  ({
    task_id: "t1",
    dmp_id: "dmp-1",
    title: "Back up raw files",
    lifecycle_stage: "collect",
    status: "todo",
    priority: "medium",
    progress_percent: 0,
    checklist: [],
    evidence: { type: "none" },
    generated_by: "user",
    ...over,
  }) as unknown as Task;

let ask: ReturnType<typeof useConfirm>;
const Asker = () => {
  ask = useConfirm();
  return null;
};

const states: Record<string, () => Promise<void>> = {
  "output card, raw, a value from the earlier scale": () =>
    show(() => <DatasetCard dataset={dataset()} />),
  "output card, software": () =>
    show(() => <DatasetCard dataset={software()} />),
  "output card, a research domain's fields": () =>
    show(() => <DatasetCard dataset={inDomain()} />),
  "cost list": async () => {
    draft({ cost: costs });
    await show(() => <CostList />);
  },
  "contributor list": async () => {
    draft({ contributor: people });
    await show(() => <ContributorList />);
  },
  "plan summary": () =>
    show(() => (
      <DmpReview
        draft={
          {
            title: "Saved plan",
            dataset: [dataset(), software()],
            contributor: people,
            cost: costs,
          } as never
        }
      />
    )),
  "review, nothing to review": async () => {
    useDmpStore.setState({ openDmpId: "dmp-1", draft: {}, dmps: [] } as never);
    await show(() => <ReviewSubmit />);
  },
  "steps, on the second": () =>
    show(() => (
      <Stepper steps={[{ label: "1" }, { label: "2" }]} activeIndex={1} />
    )),
  "steps, all done": () =>
    show(() => (
      <Stepper steps={[{ label: "1" }, { label: "2" }]} activeIndex={2} />
    )),
  "a notice": async () => {
    useToastStore.setState({
      toasts: [{ id: "1", title: "Saved plan" }],
    } as never);
    await show(() => <Toaster />);
  },
  "sign-in frame": () => show(() => <AuthLayout>{null}</AuthLayout>),
  "dialog, removing a cost": async () => {
    await states["cost list"]();
    await clickRemove();
  },
  "dialog, removing a contributor": async () => {
    await states["contributor list"]();
    await clickRemove();
  },
  "dialog, removing an output": async () => {
    await show(() => <DatasetCard dataset={software()} />);
    await click(host.querySelector(TRASH)?.closest("button"));
  },
  "dialog, switching domain": async () => {
    await states["output card, a research domain's fields"]();
    const select = [...host.querySelectorAll("select")].find((s) =>
      [...s.options].some((o) => o.value === "generic"),
    )!;
    await choose(select, "generic");
  },
  "dialog, discarding changes": async () => {
    inForce();
    await show(() => <PlanChanges />);
    await click([...host.querySelectorAll("button")].at(-1));
  },
  "dialog, asked with no labels": async () => {
    await show(() => <Asker />);
    await act(async () => void ask({ title: "Saved plan" }));
  },
  "dialog, drawn with no labels": () =>
    show(() => (
      <ConfirmDialog
        open
        onOpenChange={() => undefined}
        title="Saved plan"
        onConfirm={() => undefined}
      />
    )),
};

beforeEach(() => {
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  useLocaleStore.setState({ locale: "en" });
  useToastStore.setState({ toasts: [] });
  useDmpStore.setState({ openDmpId: null, dmps: [], draft: {} } as never);
});

const before = englishBefore as Record<string, string[]>;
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
      fs.writeFileSync(
        path.join(
          process.cwd(),
          "src/pages/createDMP/editorWordsEnglish.fixture.json",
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
      expect(seen().length).toBe((before[state] ?? []).length);
    });

    it(`${state}: follows a change of language`, async () => {
      await reach();
      act(() => useLocaleStore.getState().setLocale("th"));
      // A dialog's title and text were worded when it was asked for.
      const words = state.startsWith("dialog, ")
        ? seenIn(dialog()!).filter((e) =>
            /^text:(Keep|Cancel|Discard|Confirm)$/.test(e),
          )
        : notThai(seen());
      expect(words).toEqual([]);
    });
  }
});

describe("what's chosen and saved doesn't change with the language", () => {
  it("the output's stored values, whatever they're called", async () => {
    useLocaleStore.setState({ locale: "th" });
    await states["output card, raw, a value from the earlier scale"]();
    const values = [...host.querySelectorAll("select")].map((s) => s.value);
    for (const stored of ["planned", "open", "no", "yes", "Standard"])
      expect(values).toContain(stored);
  });

  it("removing a cost: keeping it keeps it, confirming removes it", async () => {
    useLocaleStore.setState({ locale: "th" });
    const removeCost = vi.fn();
    const real = useDmpStore.getState().removeCost;
    useDmpStore.setState({ removeCost } as never);
    const press = (text: string) =>
      click(
        [...dialog()!.querySelectorAll("button")].find(
          (b) => b.textContent === text,
        ),
      );
    await states["dialog, removing a cost"]();
    await press("เก็บไว้");
    expect(removeCost).not.toHaveBeenCalled();
    await clickRemove();
    await press("ลบ");
    expect(removeCost).toHaveBeenCalledWith("dmp-1", "c2");
    useDmpStore.setState({ removeCost: real } as never);
  });
});

describe("a dialog still wholly in English keeps an English button", () => {
  // These screens aren't localized yet; one Thai button wouldn't help.
  const english: Record<string, [() => Promise<void>, string]> = {
    "deleting a task": [
      async () => {
        await show(() => <TaskCard task={task()} onEdit={() => undefined} />);
        await click(
          host.querySelector('[aria-label="Delete Back up raw files"]'),
        );
      },
      "Keep",
    ],
    "cancelling a task": [
      async () => {
        await show(() => (
          <TaskCard
            task={task({ evidence: { type: "url", ref: "10.5281/x" } })}
            onEdit={() => undefined}
          />
        ));
        await click(
          host.querySelector('[aria-label="Cancel Back up raw files"]'),
        );
      },
      "Keep",
    ],
    "removing a file": [
      async () => {
        useProjectStore.setState({
          projects: [{ project_id: "p1", project_name: "Reef" }],
          files: [
            {
              file_id: "f1",
              project_id: "p1",
              filename: "notes.docx",
              purpose: "evidence",
              uploaded_at: new Date(2026, 0, 1),
            },
          ],
        } as never);
        await show(() => <FileList projectId="p1" />);
        await click(host.querySelector('[aria-label="Remove notes.docx"]'));
      },
      "Keep",
    ],
    "restoring a version": [
      async () => {
        inForce();
        await show(() => <VersionHistory />);
        await click(
          [...host.querySelectorAll("button")].find((b) =>
            /restore/i.test(b.textContent ?? ""),
          ),
        );
      },
      "Keep",
    ],
    "clearing notifications": [
      async () => {
        useNotificationStore.setState({
          notifications: [
            {
              notification_id: "n1",
              user_id: "u1",
              type: "dmp_approved",
              title: "Plan approved",
              created_at: new Date(2026, 0, 1),
            },
          ],
          status: "ready",
          unread: 1,
          load: vi.fn(async () => undefined),
        } as never);
        await show(() => <Notifications />);
        await click(
          [...host.querySelectorAll("button")].find(
            (b) => b.textContent?.trim() === "Clear all",
          ),
        );
      },
      "Keep",
    ],
    "creating a project": [
      () =>
        show(() => <CreateProjectDialog open onOpenChange={() => undefined} />),
      "Cancel",
    ],
  };
  for (const [name, [reach, word]] of Object.entries(english))
    it(name, async () => {
      useLocaleStore.setState({ locale: "th" });
      await reach();
      expect(
        [...dialog()!.querySelectorAll("button")].map((b) =>
          b.textContent?.trim(),
        ),
      ).toContain(word);
    });
});
