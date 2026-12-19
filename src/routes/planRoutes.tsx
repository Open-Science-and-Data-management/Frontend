import React from "react";
import { Navigate, useLocation, useParams } from "react-router-dom";
import { useDmpStore } from "@/store/dmpStore";

/**
 * Every screen that works on one plan carries the plan's id in its URL
 * (audit F5): `/dmp/:dmpId/edit|dcc|review|status`. The URL, not the
 * browser-wide `currentDmpId` in localStorage, says which plan a tab is on,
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

/** The plan this screen is about: the URL's, else the one open in the store. */
export const usePlanId = () => {
  const { dmpId } = useParams<{ dmpId: string }>();
  const open = useDmpStore((s) => s.currentDmpId);
  return dmpId ?? open;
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

/**
 * Opens the plan the URL names before its screen renders. Opening follows
 * the URL only: when the plan is closed from inside the screen (archived,
 * discarded), it doesn't reopen while the screen navigates away.
 */
export const PlanRoute: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { dmpId } = useParams<{ dmpId: string }>();
  const current = useDmpStore((s) => s.currentDmpId);

  React.useEffect(() => {
    if (dmpId && useDmpStore.getState().currentDmpId !== dmpId)
      useDmpStore.getState().openDmp(dmpId);
  }, [dmpId]);

  if (!dmpId) return <Navigate to="/dmps" replace />;
  if (current !== dmpId)
    return (
      <div className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
        Loading the plan…
      </div>
    );
  return <>{children}</>;
};

/**
 * The URLs from before plans had ids in them (`/dmp/create`, `/dmp/dcc`,
 * …): old bookmarks and links go to the same screen of the plan last open
 * in this browser, or to the plan list when there's none.
 */
export const LegacyPlanRedirect: React.FC<{ step: PlanStep }> = ({ step }) => {
  const open = useDmpStore((s) => s.currentDmpId);
  const { search } = useLocation();
  return (
    <Navigate
      replace
      to={open ? `${planPath(open, step)}${search}` : "/dmps"}
    />
  );
};
