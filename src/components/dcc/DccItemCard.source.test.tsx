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

import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { DCC_CHECKLIST } from "@/config/dcc";
import {
  t,
  type DccAnswer,
  type DccItem,
  type DccSuggestion,
} from "@/config/dcc/types";
import { useLocaleStore } from "@/i18n";
import { useAuthStore } from "@/store/authStore";
import { useDccStore } from "@/store/dccStore";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { DccItemCard } from "./DccItemCard";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const WITH_PROPOSAL = {
  en: "No suggestion from the proposal for this item yet · Pick the option that fits your project",
  th: "ยังไม่มีคำแนะนำจากข้อเสนอโครงการสำหรับข้อนี้ · เลือกตัวเลือกที่ตรงกับโครงการ",
};
const WITHOUT_PROPOSAL = {
  en: "This plan wasn't made from a proposal · Pick the option that fits your project",
  th: "แผนนี้ไม่ได้สร้างจากข้อเสนอโครงการ · เลือกตัวเลือกที่ตรงกับโครงการ",
};
const ALL_LINES = [
  ...Object.values(WITH_PROPOSAL),
  ...Object.values(WITHOUT_PROPOSAL),
];
const CLAIMS = [
  "entered by you",
  "คุณกรอก",
  "AI guess",
  "คาดเดา",
  "From the proposal",
  "อ้างจาก proposal",
];

const consent = DCC_CHECKLIST.find((i) => i.id === "4.1")!;
const noPeople = consent.options!.find((o) =>
  o.writes?.some(
    (w) => w.field === "ethical_issues_exist" && w.value === false,
  ),
)!;
const other = DCC_CHECKLIST.find((i) => i.id === "8.1")!;
const confirmItem = DCC_CHECKLIST.find((i) => i.kind === "confirm")!;

let container: HTMLDivElement;
let root: Root | null = null;

const plan = (proposal: "yes" | "no" | "unknown") => {
  useDmpStore.setState({
    openDmpId: "p1",
    status: "draft",
    draft: {} as never,
    dmps:
      proposal === "unknown"
        ? []
        : ([{ dmp_id: "p1", project_id: "proj-1" }] as never),
  });
  useProjectStore.setState({
    projects:
      proposal === "unknown"
        ? []
        : ([
            {
              project_id: "proj-1",
              ...(proposal === "yes" ? { proposal_file_id: "file-30" } : {}),
            },
          ] as never),
  });
};

const render = async (item: DccItem) => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () =>
    root!.render(
      <MemoryRouter>
        <ConfirmProvider>
          <DccItemCard item={item} disabled={false} />
        </ConfirmProvider>
      </MemoryRouter>,
    ),
  );
};

const answered = (item: DccItem, status: "answered" | "skipped"): DccAnswer =>
  ({
    item_id: item.id,
    status,
    option_ids: status === "answered" ? [item.options![0].id] : [],
    answered_by: "user-1",
    answered_at: "2026-12-20T00:00:00Z",
  }) as DccAnswer;

const sourceLine = () =>
  [...container.querySelectorAll("p")].find((p) =>
    ALL_LINES.some((l) => p.textContent?.includes(l)),
  );

beforeEach(() => {
  useLocaleStore.setState({ locale: "en" });
  useAuthStore.setState({ userId: "user-1" });
  useDccStore.setState({
    dmpId: "p1",
    mode: "local",
    answers: {},
    suggestions: {},
    status: "ready",
  });
  plan("yes");
});

afterEach(() => {
  if (root) act(() => root!.unmount());
  root = null;
  container?.remove();
});

describe("DccItemCard: where an unanswered item stands before any suggestion", () => {
  it("a plan made from a proposal says the proposal has no suggestion for this item yet", async () => {
    await render(other);
    expect(container.textContent).toContain(WITH_PROPOSAL.en);
    expect(container.textContent).not.toContain(WITHOUT_PROPOSAL.en);
  });

  it("a plan whose project has no proposal says so", async () => {
    plan("no");
    await render(other);
    expect(container.textContent).toContain(WITHOUT_PROPOSAL.en);
    expect(container.textContent).not.toContain(WITH_PROPOSAL.en);
  });

  it("says it in Thai", async () => {
    useLocaleStore.setState({ locale: "th" });
    await render(other);
    expect(container.textContent).toContain(WITH_PROPOSAL.th);
  });

  it("says the no-proposal line in Thai", async () => {
    useLocaleStore.setState({ locale: "th" });
    plan("no");
    await render(other);
    expect(container.textContent).toContain(WITHOUT_PROPOSAL.th);
  });

  it("follows a change of language while open", async () => {
    await render(other);
    act(() => useLocaleStore.setState({ locale: "th" }));
    expect(container.textContent).toContain(WITH_PROPOSAL.th);
    expect(container.textContent).not.toContain(WITH_PROPOSAL.en);
  });

  it("follows the proposal being removed from the project while open", async () => {
    await render(other);
    act(() =>
      useProjectStore.setState({
        projects: [{ project_id: "proj-1" }] as never,
      }),
    );
    expect(container.textContent).toContain(WITHOUT_PROPOSAL.en);
  });

  it("goes by the open plan's project, not another plan in the list", async () => {
    useDmpStore.setState({
      dmps: [
        { dmp_id: "p0", project_id: "proj-0" },
        { dmp_id: "p1", project_id: "proj-1" },
      ] as never,
    });
    useProjectStore.setState({
      projects: [
        { project_id: "proj-0", proposal_file_id: "file-1" },
        { project_id: "proj-1" },
      ] as never,
    });
    await render(other);
    expect(container.textContent).toContain(WITHOUT_PROPOSAL.en);
    expect(container.textContent).not.toContain(WITH_PROPOSAL.en);
  });

  it("claims nothing when the plan's project isn't known", async () => {
    plan("unknown");
    await render(other);
    expect(sourceLine()).toBeUndefined();
  });

  it("the options are described by the line", async () => {
    await render(other);
    const line = sourceLine()!;
    expect(line.id).not.toBe("");
    const group = container.querySelector("[role=radiogroup], [role=group]")!;
    expect(group.getAttribute("aria-describedby")?.split(" ")).toContain(
      line.id,
    );
  });

  it("each card's line has its own id", async () => {
    await render(other);
    const first = sourceLine()!.id;
    act(() => root!.unmount());
    container.remove();
    await render(consent);
    expect(sourceLine()!.id).not.toBe(first);
  });
});

describe("DccItemCard: the line gives way to what is really there", () => {
  it("a server suggestion for this item hides it and keeps the AI badge", async () => {
    useDccStore.setState({
      mode: "server",
      suggestions: {
        [other.id]: {
          item_id: other.id,
          recommended_option_id: other.options![0].id,
        } as DccSuggestion,
      },
    });
    await render(other);
    expect(sourceLine()).toBeUndefined();
    expect(container.textContent).toContain(
      `AI suggests ${t(other.options![0].label)}`,
    );
  });

  it("a suggestion that only quotes the proposal hides it too", async () => {
    useDccStore.setState({
      mode: "server",
      suggestions: {
        [other.id]: {
          item_id: other.id,
          quote: "PI owns the plan",
        } as DccSuggestion,
      },
    });
    await render(other);
    expect(sourceLine()).toBeUndefined();
  });

  it("a suggestion for another item does not hide this item's line", async () => {
    useDccStore.setState({
      mode: "server",
      suggestions: {
        [consent.id]: {
          item_id: consent.id,
          recommended_option_id: consent.options![0].id,
        } as DccSuggestion,
      },
    });
    await render(other);
    expect(container.textContent).toContain(WITH_PROPOSAL.en);
  });

  it("a suggestion kept from server mode does not count in local mode", async () => {
    useDccStore.setState({
      mode: "local",
      suggestions: {
        [other.id]: {
          item_id: other.id,
          recommended_option_id: other.options![0].id,
        } as DccSuggestion,
      },
    });
    await render(other);
    expect(container.textContent).toContain(WITH_PROPOSAL.en);
  });

  it("an answered item shows no line", async () => {
    useDccStore.setState({
      answers: { [other.id]: answered(other, "answered") },
    });
    await render(other);
    expect(sourceLine()).toBeUndefined();
  });

  it("a skipped item shows no line", async () => {
    useDccStore.setState({
      answers: { [other.id]: answered(other, "skipped") },
    });
    await render(other);
    expect(sourceLine()).toBeUndefined();
  });

  it("the line goes once the item is answered on screen", async () => {
    await render(other);
    act(() =>
      useDccStore.setState({
        answers: { [other.id]: answered(other, "answered") },
      }),
    );
    expect(sourceLine()).toBeUndefined();
  });

  it("an item that confirms draft fields shows no line", async () => {
    await render(confirmItem);
    expect(sourceLine()).toBeUndefined();
  });
});

describe("DccItemCard: a draft value makes no claim about where it came from", () => {
  it("keeps the neutral draft badge and the line, and says nothing about the value's source", async () => {
    useDmpStore.setState({ draft: { ethical_issues_exist: false } as never });
    await render(consent);
    expect(container.textContent).toContain(
      `Draft matches ${t(noPeople.label)}`,
    );
    expect(container.textContent).toContain(WITH_PROPOSAL.en);
    for (const claim of CLAIMS)
      expect(container.textContent).not.toContain(claim);
  });

  it("says nothing about the source in Thai either", async () => {
    useLocaleStore.setState({ locale: "th" });
    useDmpStore.setState({ draft: { ethical_issues_exist: false } as never });
    await render(consent);
    expect(container.textContent).toContain(WITH_PROPOSAL.th);
    for (const claim of CLAIMS)
      expect(container.textContent).not.toContain(claim);
  });

  it("a provenance on the plan changes nothing on the card", async () => {
    useDmpStore.setState({
      draft: { ethical_issues_exist: false } as never,
      provenance: { ethical_issues_exist: { source: "none" } },
    });
    await render(consent);
    expect(container.textContent).toContain(WITH_PROPOSAL.en);
    for (const claim of CLAIMS)
      expect(container.textContent).not.toContain(claim);
  });
});
