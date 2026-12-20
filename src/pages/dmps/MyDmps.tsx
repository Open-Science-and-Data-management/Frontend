import React from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { FileText, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { DmpListCard } from "@/components/dmp/DmpListCard";
import { buildDmpList, useDmpStore, type DmpRecord } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import { useConfirm } from "@/components/ui/confirm-provider";
import { planHome } from "@/routes/planRoutes";
import { useT, type MessageKey } from "@/i18n";

type StatusFilter = "all" | DmpRecord["status"] | "archived";
type SortKey = "updated" | "created" | "title" | "status";

const STATUS_OPTIONS: { value: StatusFilter; label: MessageKey }[] = [
  { value: "all", label: "mydmps.status.all" },
  { value: "draft", label: "mydmps.status.draft" },
  { value: "pending", label: "mydmps.status.pending" },
  { value: "approved", label: "mydmps.status.approved" },
  { value: "archived", label: "mydmps.status.archived" },
];

const SORT_OPTIONS: { value: SortKey; label: MessageKey }[] = [
  { value: "updated", label: "mydmps.sort.updated" },
  { value: "created", label: "mydmps.sort.created" },
  { value: "title", label: "mydmps.sort.title" },
  { value: "status", label: "mydmps.sort.status" },
];

// Draft first: the plans still needing work should surface above finished ones.
const STATUS_ORDER: Record<DmpRecord["status"], number> = {
  draft: 0,
  pending: 1,
  approved: 2,
};

export const MyDmps: React.FC = () => {
  const navigate = useNavigate();
  const say = useT();
  const dmps = useDmpStore((s) => s.dmps);
  const draft = useDmpStore((s) => s.draft);
  const status = useDmpStore((s) => s.status);
  const openDmpId = useDmpStore((s) => s.openDmpId);
  const lastActiveDmpId = useDmpStore((s) => s.lastActiveDmpId);
  const draftCreatedAt = useDmpStore((s) => s.draftCreatedAt);
  const draftUpdatedAt = useDmpStore((s) => s.draftUpdatedAt);
  const tasksGenerated = useDmpStore((s) => s.tasksGenerated);
  const openDmp = useDmpStore((s) => s.openDmp);
  const unarchiveDmp = useDmpStore((s) => s.unarchiveDmp);
  const confirm = useConfirm();
  const projects = useProjectStore((s) => s.projects);

  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");
  const [projectFilter, setProjectFilter] = React.useState("all");
  const [sort, setSort] = React.useState<SortKey>("updated");

  const projectName = React.useCallback(
    (id?: string) =>
      projects.find((p) => p.project_id === id)?.project_name ?? undefined,
    [projects],
  );

  const all = React.useMemo(
    () =>
      buildDmpList({
        includeArchived: true,
        dmps,
        draft,
        status,
        openDmpId,
        draftCreatedAt,
        draftUpdatedAt,
        tasksGenerated,
      }),
    [
      dmps,
      draft,
      status,
      openDmpId,
      draftCreatedAt,
      draftUpdatedAt,
      tasksGenerated,
    ],
  );

  const visible = React.useMemo(() => {
    const q = query.trim().toLowerCase();

    const filtered = all.filter((dmp) => {
      // Archived plans show only under their own filter.
      if (statusFilter === "archived") {
        if (!dmp.archived_at) return false;
      } else {
        if (dmp.archived_at) return false;
        if (statusFilter !== "all" && dmp.status !== statusFilter) return false;
      }
      if (projectFilter !== "all" && dmp.project_id !== projectFilter)
        return false;
      if (!q) return true;
      return [dmp.title, dmp.description, projectName(dmp.project_id)]
        .filter(Boolean)
        .some((text) => (text as string).toLowerCase().includes(q));
    });

    return filtered.sort((a, b) => {
      switch (sort) {
        case "title":
          return a.title.localeCompare(b.title);
        case "created":
          return b.created_at.getTime() - a.created_at.getTime();
        case "status":
          return (
            STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
            b.updated_at.getTime() - a.updated_at.getTime()
          );
        default:
          return b.updated_at.getTime() - a.updated_at.getTime();
      }
    });
  }, [all, query, statusFilter, projectFilter, sort, projectName]);

  const isFiltered =
    query.trim() !== "" || statusFilter !== "all" || projectFilter !== "all";

  const clearFilters = () => {
    setQuery("");
    setStatusFilter("all");
    setProjectFilter("all");
  };

  const handleOpen = async (dmp: DmpRecord) => {
    if (dmp.archived_at) {
      const ok = await confirm({
        title: say("mydmps.unarchiveTitle"),
        description: say("mydmps.unarchiveHint"),
        confirmLabel: say("mydmps.unarchive"),
        cancelLabel: say("mydmps.keep"),
      });
      if (!ok || !(await unarchiveDmp(dmp.dmp_id))) return;
    }
    // Editing an approved or pending plan isn't the researcher's call, so those
    // open on the status screen instead of the editor.
    const opened = openDmp(dmp.dmp_id) ?? dmp;
    navigate(planHome(opened));
  };

  return (
    <>
      <Helmet>
        <title>{say("mydmps.pageTitle")}</title>
      </Helmet>

      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {say("dmp.myDmps")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {say("mydmps.intro")}
            </p>
          </div>
          <Button onClick={() => navigate("/upload")}>
            {say("mydmps.newDmp")}
          </Button>
        </div>

        {all.length > 0 && (
          <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={say("mydmps.searchPlaceholder")}
                aria-label={say("mydmps.search")}
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as StatusFilter)
                }
                aria-label={say("mydmps.filterStatus")}
                className="sm:w-48"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {say(option.label)}
                  </option>
                ))}
              </Select>

              <Select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                aria-label={say("mydmps.filterProject")}
                className="sm:w-52"
              >
                <option value="all">{say("mydmps.allProjects")}</option>
                {projects.map((project) => (
                  <option key={project.project_id} value={project.project_id}>
                    {project.project_name}
                  </option>
                ))}
              </Select>

              <Select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label={say("mydmps.sort")}
                className="sm:w-44"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {say("mydmps.sortOption", { label: say(option.label) })}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        )}

        {all.length > 0 && (
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <p>
              {say(
                all.length === 1
                  ? "mydmps.showing.one"
                  : "mydmps.showing.other",
                { shown: visible.length, total: all.length },
              )}
            </p>
            {isFiltered && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                {say("mydmps.clearFilters")}
              </Button>
            )}
          </div>
        )}

        {all.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={say("mydmps.none")}
            description={say("mydmps.noneHint")}
            action={
              <Button onClick={() => navigate("/upload")}>
                {say("mydmps.start")}
              </Button>
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={SlidersHorizontal}
            title={say("mydmps.noMatch")}
            description={say("mydmps.noMatchHint")}
            action={
              <Button variant="outline" onClick={clearFilters}>
                {say("mydmps.clearFilters")}
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4">
            {visible.map((dmp) => (
              <DmpListCard
                key={dmp.dmp_id}
                dmp={dmp}
                projectName={projectName(dmp.project_id)}
                isCurrent={dmp.dmp_id === lastActiveDmpId}
                onOpen={handleOpen}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
};
