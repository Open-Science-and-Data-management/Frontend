import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { format, formatDistanceToNow } from "date-fns";
import { th } from "date-fns/locale";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { DmpReview } from "@/components/dmp/DmpReview";
import { VersionHistory } from "@/components/dmp/VersionHistory";
import { TaskReadOnlyList } from "@/components/task/TaskReadOnlyList";
import { TaskTimeline } from "@/components/task/TaskTimeline";
import { TaskCard } from "@/components/task/TaskCard";
import { TaskEvidence } from "@/components/task/TaskEvidence";
import { FileList } from "@/components/file/FileList";
import { Notifications } from "@/pages/notifications/Notifications";
import { ProjectDetail } from "@/pages/projects/ProjectDetail";
import { useLocaleStore } from "@/i18n";
import { useDmpStore } from "@/store/dmpStore";
import { useNotificationStore } from "@/store/notificationStore";
import { useProjectStore } from "@/store/projectStore";
import type { Task } from "@/types/task";

/**
 * Dates where they're shown (E), on the screens no other localization test
 * draws: in English exactly as before (each its old date-fns pattern), in
 * Thai the Thai way (Buddhist Era years), and following a change of
 * language while shown.
 */
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const NOW = new Date(2026, 2, 10, 12, 0);
const day = (d: number, m = 2) => new Date(2026, m, d, 9, 0);
const thai = (d: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("th-TH", options).format(d);
const thaiDate = (d: Date) =>
  thai(d, { day: "numeric", month: "short", year: "numeric" });
const thaiDayMonth = (d: Date) => thai(d, { day: "numeric", month: "short" });
const agoEn = (d: Date) => formatDistanceToNow(d, { addSuffix: true });
const agoTh = (d: Date) =>
  formatDistanceToNow(d, { addSuffix: true, locale: th });

let host: HTMLDivElement;
let root: Root;
const page = () => document.body.textContent?.replace(/\s+/g, " ") ?? "";
const labels = () =>
  [...document.body.querySelectorAll("[aria-label]")]
    .map((e) => e.getAttribute("aria-label") ?? "")
    .join(" | ");
const show = (entry: string, path: string, element: React.ReactElement) =>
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

const task = (over: Partial<Task>): Task =>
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
  }) as Task;
const version = (number: number, over: object) => ({
  number,
  status: "approved",
  edit_type: "major",
  changes: [],
  snapshot: {},
  created_at: day(1),
  minor_edits: [],
  ...over,
});

/** Each site: how to show it, and the dates it should show in each language. */
const sites: Record<
  string,
  {
    reach: () => Promise<void>;
    en: () => string[];
    th: () => string[];
    where?: () => string;
  }
> = {
  "a plan's dates in the plan summary": {
    reach: () =>
      show(
        "/",
        "/",
        <DmpReview
          draft={
            {
              title: "Reef",
              begin_date: day(1),
              end_date: day(20, 11),
            } as never
          }
        />,
      ),
    en: () => [format(day(1), "PP"), format(day(20, 11), "PP")],
    th: () => [thaiDate(day(1)), thaiDate(day(20, 11))],
  },
  "a version's date in the plan's history": {
    reach: async () => {
      useDmpStore.setState({
        openDmpId: "dmp-1",
        dmps: [
          {
            dmp_id: "dmp-1",
            title: "Reef",
            status: "approved",
            active_version: 1,
            versions: [version(1, { decided_at: day(4) })],
            draft: {},
          },
        ],
      } as never);
      await show("/dmp/dmp-1/status", "/dmp/:dmpId/status", <VersionHistory />);
    },
    en: () => [format(day(4), "d MMM yyyy")],
    th: () => [thaiDate(day(4))],
  },
  "a task's due date, read only": {
    reach: () =>
      show(
        "/",
        "/",
        <TaskReadOnlyList
          tasks={[task({ end_date: day(25) })]}
          datasets={[]}
        />,
      ),
    en: () => [format(day(25), "PP")],
    th: () => [thaiDate(day(25))],
  },
  "the task timeline's weeks and bars": {
    reach: () =>
      show(
        "/",
        "/",
        <TaskTimeline
          tasks={[task({ start_date: day(11), end_date: day(13) })]}
          onEdit={() => undefined}
        />,
      ),
    // The first week shown starts on Monday 9 March.
    en: () => [
      format(day(9), "d MMM"),
      `${format(day(11), "d MMM")} to ${format(day(13), "d MMM")}`,
    ],
    th: () => [
      thaiDayMonth(day(9)),
      thaiDayMonth(day(11)),
      thaiDayMonth(day(13)),
    ],
    where: () => `${page()} | ${labels()}`,
  },
  "a task card's due date": {
    reach: () =>
      show(
        "/",
        "/",
        <TaskCard
          task={task({ end_date: day(25) })}
          onEdit={() => undefined}
        />,
      ),
    en: () => [`Due ${format(day(25), "d MMM yyyy")}`],
    th: () => [thaiDate(day(25))],
  },
  "the day a task was closed": {
    reach: () =>
      show(
        "/",
        "/",
        <TaskEvidence
          task={task({
            status: "done",
            progress_percent: 100,
            completed_at: day(1),
            evidence: {
              type: "url",
              ref: "10.5281/zenodo.1",
              label: "10.5281/zenodo.1",
            },
          })}
        />,
      ),
    // As the browser writes a date, as before.
    en: () => [day(1).toLocaleDateString()],
    th: () => [thaiDate(day(1))],
  },
  "a file's upload and replace dates": {
    reach: async () => {
      useProjectStore.setState({
        projects: [{ project_id: "p1", project_name: "Reef Project" }],
        files: [
          {
            file_id: "f1",
            project_id: "p1",
            filename: "notes.docx",
            purpose: "evidence",
            uploaded_at: day(2),
            superseded_at: day(6),
            metadata: { byte_size: 2048 },
          },
        ],
      } as never);
      await show("/", "/", <FileList projectId="p1" />);
    },
    en: () => [format(day(2), "PP"), format(day(6), "PP")],
    th: () => [thaiDate(day(2)), thaiDate(day(6))],
  },
  "when a notification came": {
    reach: async () => {
      useNotificationStore.setState({
        notifications: [
          {
            notification_id: "n1",
            user_id: "u1",
            type: "dmp_approved",
            title: "Plan approved",
            created_at: day(1),
          },
        ],
        status: "ready",
        unread: 1,
        load: vi.fn(async () => undefined),
      } as never);
      await show("/", "/", <Notifications />);
    },
    en: () => [agoEn(day(1))],
    th: () => [agoTh(day(1))],
  },
  "a project's proposal date and plan update": {
    reach: async () => {
      useProjectStore.setState({
        projects: [
          {
            project_id: "p1",
            project_name: "Reef Project",
            proposal_file_id: "f1",
          },
        ],
        files: [
          {
            file_id: "f1",
            project_id: "p1",
            filename: "proposal.docx",
            uploaded_at: day(3),
          },
        ],
        members: [],
      } as never);
      useDmpStore.setState({
        dmps: [
          {
            dmp_id: "dmp-1",
            project_id: "p1",
            title: "Reef",
            status: "draft",
            versions: [],
            draft: {},
            created_at: day(1),
            updated_at: day(5),
          },
        ],
      } as never);
      await show("/projects/p1", "/projects/:projectId", <ProjectDetail />);
    },
    en: () => [format(day(3), "PP"), agoEn(day(5))],
    th: () => [thaiDate(day(3)), agoTh(day(5))],
  },
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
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
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("dates where they're shown", () => {
  for (const [name, site] of Object.entries(sites)) {
    const text = () => (site.where ?? page)();

    it(`${name}: in English, as before`, async () => {
      await site.reach();
      for (const date of site.en()) expect(text(), date).toContain(date);
    });

    it(`${name}: in Thai, the Thai way`, async () => {
      useLocaleStore.setState({ locale: "th" });
      await site.reach();
      for (const date of site.th()) expect(text(), date).toContain(date);
      for (const date of site.en()) expect(text(), date).not.toContain(date);
    });

    it(`${name}: follows a change of language`, async () => {
      await site.reach();
      act(() => useLocaleStore.getState().setLocale("th"));
      for (const date of site.th()) expect(text(), date).toContain(date);
    });
  }
});
