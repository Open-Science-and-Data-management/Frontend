import React from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useT, type MessageKey } from "@/i18n";
import { planIdOrNull, useDmpStore } from "@/store/dmpStore";

/**
 * Every screen that works on one plan carries the plan's id in its URL
 * (audit F5): `/dmp/:dmpId/edit|dcc|review|status`. The URL, not the
 * browser-wide `lastActiveDmpId` in localStorage, says which plan a tab is on,
 * so each tab keeps its own plan, a reload comes back to the same one, and
 * links can be bookmarked or shared.
 */
export type PlanStep = "edit" | "dcc" | "review" | "status";

export const planPath = (
  dmpId: string,
  step: PlanStep,
  query: Record<string, string | undefined> = {},
) => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  const qs = params.toString();
  return `/dmp/${encodeURIComponent(dmpId)}/${step}${qs ? `?${qs}` : ""}`;
};

/** The editor, opened on a section (and field) when given. */
export const editPath = (dmpId: string, section?: string, field?: string) =>
  planPath(dmpId, "edit", { section, field });

/** Where a plan opens: drafts in the editor, the rest on Status. */
export const planHome = (plan: { dmp_id: string; status: string }) =>
  planPath(plan.dmp_id, plan.status === "draft" ? "edit" : "status");

/**
 * The plan in this screen's URL, and nothing else: what a screen passes to
 * the store's plan actions, so a change made from it can only reach its own
 * plan (F5 layer 2). Null off a plan screen; never the last opened plan.
 */
export const useRoutePlanId = (): string | null => {
  const { dmpId } = useParams<{ dmpId: string }>();
  return dmpId ?? null;
};

/**
 * The plan this screen is about: the URL's. Screens without one (Home's
 * "continue") get the plan last opened in this browser, only to link to it.
 */
export const usePlanId = () => {
  const { dmpId } = useParams<{ dmpId: string }>();
  const last = useDmpStore((s) => s.lastActiveDmpId);
  return dmpId ?? last;
};

/** Paths for the plan this screen is about (see `usePlanId`). */
export const usePlanPath = () => {
  const dmpId = usePlanId();
  return React.useMemo(
    () => ({
      to: (step: PlanStep, query?: Record<string, string | undefined>) =>
        dmpId ? planPath(dmpId, step, query) : "/dmps",
      edit: (section?: string, field?: string) =>
        dmpId ? editPath(dmpId, section, field) : "/dmps",
    }),
    [dmpId],
  );
};

type Problem = "not_found" | "forbidden" | "failed" | "archived" | "closed";

const PlanProblem: React.FC<{
  problem: Problem;
  onRetry?: () => void;
  unsavedKept?: boolean;
}> = ({ problem, onRetry, unsavedKept }) => {
  const tr = useT();
  const key = problem === "not_found" ? "notFound" : problem;
  return (
    <div
      role="alert"
      className="flex h-[60vh] flex-col items-center justify-center gap-2 text-center"
    >
      <p className="text-lg font-medium">{tr(`plan.${key}.title` as MessageKey)}</p>
      <p className="max-w-md text-sm text-muted-foreground">
        {tr(`plan.${key}.body` as MessageKey)}
      </p>
      {unsavedKept && (
        <p className="max-w-md text-sm text-muted-foreground">
          {tr("plan.archived.unsaved")}
        </p>
      )}
      <div className="mt-2 flex gap-2">
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry}>
            {tr("plan.retry")}
          </Button>
        )}
        <Button asChild size="sm">
          <Link to="/dmps">{tr("plan.toList")}</Link>
        </Button>
      </div>
    </div>
  );
};

/**
 * Opens the plan the URL names before its screen renders, and says plainly
 * when it can't: not found (or not this account's — the server doesn't say
 * which), no access, archived, or the server unreachable. It never falls
 * back to another plan, so the screen is always the plan the URL names.
 *
 * Opening follows the URL only: a plan closed from inside its screen
 * (archived, discarded) isn't reopened; going Back to its URL opens it
 * afresh, and an archived plan shows as archived rather than in the editor.
 */
export const PlanRoute: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { dmpId } = useParams<{ dmpId: string }>();
  const current = useDmpStore((s) => s.openDmpId);
  const openError = useDmpStore((s) => s.openError);
  const saveState = useDmpStore((s) => s.saveState);
  const record = useDmpStore((s) => s.dmps.find((d) => d.dmp_id === dmpId));
  const archived = Boolean(record?.archived_at);
  // The plan this screen has opened, to tell "closed here" from "loading".
  const openedFor = React.useRef<string | null>(null);
  // An id that isn't a plan id opens nothing: not found, without asking
  // the server, and the plan open or last opened stays as it was.
  const valid = planIdOrNull(dmpId) !== null;

  React.useEffect(() => {
    if (!dmpId || !valid) return;
    if (useDmpStore.getState().openDmpId !== dmpId)
      useDmpStore.getState().openDmp(dmpId);
    openedFor.current = dmpId;
  }, [dmpId, valid]);

  // Coming back to this tab: pick up what other tabs did meanwhile (an
  // archive, a submit, edits), so this one doesn't keep working on a plan
  // that has moved on.
  React.useEffect(() => {
    if (!dmpId) return;
    const onVisible = () => {
      const state = useDmpStore.getState();
      if (
        document.visibilityState === "visible" &&
        state.openDmpId === dmpId &&
        !state.opening
      )
        state.refreshDmp(dmpId).catch(() => {
          // Offline or similar: the next save or visit will tell.
        });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [dmpId]);

  // Archived (here, or in another tab and seen on refresh): let go of it
  // unless something in it is still unsaved.
  React.useEffect(() => {
    if (dmpId && archived && current === dmpId)
      useDmpStore.getState().releasePlan(dmpId);
  }, [dmpId, archived, current, saveState]);

  if (!dmpId) return <Navigate to="/dmps" replace />;
  if (!valid) return <PlanProblem problem="not_found" />;
  if (openError?.dmpId === dmpId)
    return (
      <PlanProblem
        problem={openError.kind}
        onRetry={
          openError.kind === "failed"
            ? () => useDmpStore.getState().openDmp(dmpId)
            : undefined
        }
      />
    );
  if (archived)
    return (
      <PlanProblem
        problem="archived"
        unsavedKept={current === dmpId && saveState !== "saved"}
      />
    );
  if (current !== dmpId)
    return openedFor.current === dmpId ? (
      <PlanProblem problem="closed" />
    ) : (
      <Loading />
    );
  // A plan never opened in this browser has nothing to show until it loads.
  if (!record) return <Loading />;
  return <>{children}</>;
};

const Loading: React.FC = () => {
  const tr = useT();
  return (
    <div
      role="status"
      className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground"
    >
      {tr("plan.loading")}
    </div>
  );
};

/**
 * The URLs from before plans had ids in them (`/dmp/create`, `/dmp/dcc`,
 * …): old bookmarks and links go to the same screen of the plan last open
 * in this browser, or to the plan list when there's none.
 */
export const LegacyPlanRedirect: React.FC<{ step: PlanStep }> = ({ step }) => {
  const last = useDmpStore((s) => s.lastActiveDmpId);
  const { search, hash } = useLocation();
  return (
    <Navigate
      replace
      to={last ? `${planPath(last, step)}${search}${hash}` : "/dmps"}
    />
  );
};
