import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Screens around the lists under test, not part of them.
vi.mock("@/components/dmp/ExportPanel", () => ({ ExportPanel: () => null }));
vi.mock("@/components/dmp/VersionHistory", () => ({
  VersionHistory: () => null,
}));
vi.mock("@/components/task/ReopenTasksPrompt", () => ({
  ReopenTasksPrompt: () => null,
}));
vi.mock("@/components/dmp/EditApprovedPlan", () => ({
  EditApprovedPlan: () => null,
}));
vi.mock("@/components/ui/quota-indicator", () => ({
  QuotaIndicator: () => null,
}));
vi.mock("@/components/project/CreateProjectDialog", () => ({
  CreateProjectDialog: () => null,
}));

import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { ChangeList } from "@/components/review/ChangeList";
import { PlanChanges } from "@/components/dmp/PlanChanges";
import { translate, useLocaleStore, type MessageKey } from "@/i18n";
import { diffPlans, type FieldChange } from "@/config/plan-diff";
import {
  useDmpStore,
  type DmpRecord,
  type PlanVersion,
} from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { Status } from "@/pages/status/Status";
import type { DmpDraft } from "@/types/dmp";

/**
 * Changes as each list shows them (D1): the review's change list, a
 * revision on the plan's status page, and the editor's pending changes.
 * In English each reads exactly as before (the stored label, "Not set");
 * in Thai, the field names and "not set" are Thai, while the person's own
 * values stay as they are.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const say = (key: string, vars?: Record<string, string | number>) =>
  translate(key as MessageKey, vars);

const inForce = {
  title: "Coral reef survey",
  description: "",
  dataset: [{ dataset_id: "d1", title: "Reef photos", access: "closed" }],
  contributor: [
    {
      contributor_id: "c1",
      name: "Somchai",
      surname: "Dee",
      role: "Researcher",
    },
  ],
};
const revised = {
  title: "Coral reef survey",
  description: "Photos from three reefs.",
  dataset: [{ dataset_id: "d1", title: "Reef photos", access: "open" }],
  contributor: [
    {
      contributor_id: "c1",
      name: "Somchai",
      surname: "Dee",
      role: "Researcher",
      user_id: "u9",
    },
  ],
};
const changes = () =>
  diffPlans(inForce as unknown as DmpDraft, revised as unknown as DmpDraft);

/** What the lists should say: in English the stored labels; in Thai, the Thai words. */
const english = [
  "Description",
  "Research output 1: Access",
  "Contributor 1: Linked account",
];
const thai = () => [
  say("changeField.description"),
  `${say("changeWords.output", { number: 1 })}: ${say("changeField.access")}`,
  `${say("changeWords.contributor", { number: 1 })}: ${say("changeField.user_id")}`,
];

let host: HTMLDivElement;
let root: Root;
const texts = () =>
  [...document.body.querySelectorAll("li")].map(
    (li) => li.textContent?.replace(/\s+/g, " ").trim() ?? "",
  );
const show = (entry: string, element: React.ReactElement, path: string) =>
  act(async () =>
    root.render(
      <HelmetProvider>
        <ConfirmProvider>
          <MemoryRouter initialEntries={[entry]}>
            <Routes>
              <Route path={path} element={element} />
            </Routes>
          </MemoryRouter>
        </ConfirmProvider>
      </HelmetProvider>,
    ),
  );

const version = (
  number: number,
  status: string,
  snapshot: unknown,
  extra: object = {},
) =>
  ({
    number,
    status,
    edit_type: "major",
    changes: [],
    snapshot,
    created_at: new Date("2026-01-01T00:00:00.000Z"),
    minor_edits: [],
    ...extra,
  }) as unknown as PlanVersion;
const record = (versions: PlanVersion[]): DmpRecord =>
  ({
    dmp_id: "dmp-1",
    project_id: "p1",
    title: "Coral reef survey",
    description: "",
    status: "approved",
    plan_mode: "institutional",
    created_at: new Date("2026-01-01T00:00:00.000Z"),
    updated_at: new Date("2026-01-02T00:00:00.000Z"),
    tasks_generated: false,
    active_version: 1,
    versions,
    draft: inForce,
  }) as unknown as DmpRecord;

const lists: Record<string, () => Promise<void>> = {
  "the review's change list": () =>
    show("/r", <ChangeList changes={changes()} />, "/r"),
  "a revision on the status page": async () => {
    useDmpStore.setState({
      dmps: [
        record([
          version(1, "approved", inForce),
          version(2, "pending", revised, { changes: changes() }),
        ]),
      ],
      openDmpId: "dmp-1",
      status: "approved",
      draft: inForce,
    } as never);
    await show("/dmp/dmp-1/status", <Status />, "/dmp/:dmpId/status");
  },
  "the editor's pending changes": async () => {
    useDmpStore.setState({
      dmps: [record([version(1, "approved", inForce)])],
      openDmpId: "dmp-1",
      status: "approved",
      draft: revised,
    } as never);
    await show("/dmp/dmp-1/screen", <PlanChanges />, "/dmp/:dmpId/screen");
  },
};

beforeEach(() => {
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  useProjectStore.setState({ users: [] } as never);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  useLocaleStore.setState({ locale: "en" });
  vi.restoreAllMocks();
});

const rows = () => texts().filter((t) => t.includes("→"));

describe("changes as each list shows them", () => {
  it("the changes are the three expected, stored with English labels", () => {
    expect(changes().map((c: FieldChange) => c.label)).toEqual(english);
  });

  for (const [name, reach] of Object.entries(lists)) {
    it(`${name}: in English, as before`, async () => {
      await reach();
      for (const label of english)
        expect(
          rows().some((r) => r.includes(label)),
          label,
        ).toBe(true);
      expect(rows().some((r) => r.includes("Not set"))).toBe(true);
      expect(
        rows().some((r) => r.includes("closed") && r.includes("open")),
      ).toBe(true);
    });

    it(`${name}: in Thai, Thai names, the person's values as they are`, async () => {
      useLocaleStore.setState({ locale: "th" });
      await reach();
      for (const label of thai())
        expect(
          rows().some((r) => r.includes(label)),
          label,
        ).toBe(true);
      for (const label of english)
        expect(
          rows().some((r) => r.includes(label)),
          label,
        ).toBe(false);
      expect(rows().some((r) => r.includes("Not set"))).toBe(false);
      expect(
        rows().some((r) => r.includes("closed") && r.includes("open")),
      ).toBe(true);
      expect(rows().some((r) => r.includes("Photos from three reefs."))).toBe(
        true,
      );
    });

    it(`${name}: follows a change of language`, async () => {
      await reach();
      act(() => useLocaleStore.getState().setLocale("th"));
      for (const label of thai())
        expect(
          rows().some((r) => r.includes(label)),
          label,
        ).toBe(true);
    });
  }

  it("a linked account set from none: 'no account' in the chosen language", async () => {
    await lists["the editor's pending changes"]();
    expect(rows().some((r) => r.includes("No account → Unknown account"))).toBe(
      true,
    );
    act(() => useLocaleStore.getState().setLocale("th"));
    expect(
      rows().some((r) =>
        r.includes(
          `${say("changeWords.noAccount")} → ${say("changeWords.unknownAccount")}`,
        ),
      ),
    ).toBe(true);
  });
});
