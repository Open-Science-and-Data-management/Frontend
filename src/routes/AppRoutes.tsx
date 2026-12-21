import React from "react";
import { BackLink } from "@/components/ui/back-link";
import { LegacyPlanRedirect, PlanRoute } from "@/routes/planRoutes";
import { Routes, Route, Navigate } from "react-router-dom";
import { useT } from "@/i18n";
import { useCurrentUser } from "@/store/authStore";
import {
  hasNotifications,
  homePathFor,
  isReviewer,
  isResearcher,
  seesPlans,
} from "@/config/roles";

/**
 * Keeps each side to its own screens. Landing on the other side's page — an
 * old bookmark, a notification link — goes to your own start page instead.
 */
const ForSide: React.FC<{
  side: "researcher" | "reviewer" | "plans" | "notifications";
  children: React.ReactElement;
}> = ({ side, children }) => {
  const role = useCurrentUser()?.role;
  const onSide =
    side === "reviewer"
      ? isReviewer(role)
      : side === "researcher"
        ? isResearcher(role)
        : side === "notifications"
          ? hasNotifications(role)
          : seesPlans(role);
  return onSide ? children : <Navigate to={homePathFor(role)} replace />;
};

const researcher = (element: React.ReactElement) => (
  <ForSide side="researcher">{element}</ForSide>
);
const reviewer = (element: React.ReactElement) => (
  <ForSide side="reviewer">{element}</ForSide>
);
/** Screens about plans and their projects: not for admin. */
const plans = (element: React.ReactElement) => (
  <ForSide side="plans">{element}</ForSide>
);
/** Not for admin, who has none. */
const notified = (element: React.ReactElement) => (
  <ForSide side="notifications">{element}</ForSide>
);

/**
 * Routes load on demand. The Suspense boundary below was already here but
 * nothing was lazy, so every screen — editor, AI dialogs, task board — shipped
 * in the first bundle whatever page you opened.
 */
const page = <T, K extends keyof T>(load: () => Promise<T>, name: K) =>
  React.lazy(() =>
    load().then((module) => ({
      default: module[name] as React.ComponentType,
    })),
  );

const Home = page(() => import("@/pages/home"), "Home");
const Upload = page(() => import("@/pages/upload"), "Upload");
const CreateDmp = page(() => import("@/pages/createDMP"), "CreateDmp");
const ReviewSubmit = page(() => import("@/pages/createDMP"), "ReviewSubmit");
const DccChecklist = page(() => import("@/pages/dcc"), "DccChecklist");
const Status = page(() => import("@/pages/status"), "Status");
const TaskDashboard = page(() => import("@/pages/tasks"), "TaskDashboard");
const Notifications = page(
  () => import("@/pages/notifications"),
  "Notifications",
);
const MyDmps = page(() => import("@/pages/dmps"), "MyDmps");
const Projects = page(() => import("@/pages/projects"), "Projects");
const ProjectDetail = page(() => import("@/pages/projects"), "ProjectDetail");
const Settings = page(() => import("@/pages/settings"), "Settings");
const HelpGuide = page(() => import("@/pages/help"), "HelpGuide");
const ReviewQueue = page(() => import("@/pages/review"), "ReviewQueue");
const ReviewDetail = page(() => import("@/pages/review"), "ReviewDetail");
const CommitteeHome = page(() => import("@/pages/review"), "CommitteeHome");

/** "/" is each side's own dashboard. */
const DashboardHome: React.FC = () => {
  const role = useCurrentUser()?.role;
  if (isReviewer(role)) return <CommitteeHome />;
  if (isResearcher(role)) return <Home />;
  return <AdminHome />;
};

/**
 * Admin has no screens yet. It lands here rather than on either side: it has
 * no access to plans, so neither the editor nor the review queue is its own.
 */
const AdminHome: React.FC = () => {
  const say = useT();
  return (
    <div className="flex h-[60vh] flex-col items-center justify-center gap-2 text-center">
      <p className="text-lg font-medium">{say("role.admin")}</p>
      <p className="max-w-md text-sm text-muted-foreground">
        {say("frame.adminBody")}
      </p>
    </div>
  );
};

const AppRoutes: React.FC = () => {
  const say = useT();
  return (
    <React.Suspense
      fallback={
        <div className="flex h-screen items-center justify-center">
          {say("frame.loading")}
        </div>
      }
    >
      <Routes>
        {/* Researcher DMP flow */}
        <Route path="/upload" element={researcher(<Upload />)} />
        {/* Each plan screen names its plan (audit F5). */}
        <Route
          path="/dmp/:dmpId/edit"
          element={researcher(<PlanRoute><CreateDmp /></PlanRoute>)}
        />
        <Route
          path="/dmp/:dmpId/dcc"
          element={researcher(<PlanRoute><DccChecklist /></PlanRoute>)}
        />
        <Route
          path="/dmp/:dmpId/review"
          element={researcher(<PlanRoute><ReviewSubmit /></PlanRoute>)}
        />
        <Route
          path="/dmp/:dmpId/status"
          element={researcher(<PlanRoute><Status /></PlanRoute>)}
        />
        {/* URLs from before: on to the plan last open in this browser. */}
        <Route path="/dmp/create" element={<LegacyPlanRedirect step="edit" />} />
        <Route path="/dmp/dcc" element={<LegacyPlanRedirect step="dcc" />} />
        <Route path="/dmp/review" element={<LegacyPlanRedirect step="review" />} />
        <Route path="/dmp/status" element={<LegacyPlanRedirect step="status" />} />
        <Route path="/tasks" element={researcher(<TaskDashboard />)} />
        <Route path="/dmps" element={researcher(<MyDmps />)} />

        {/* Committee */}
        <Route path="/review" element={reviewer(<ReviewQueue />)} />
        <Route path="/review/:dmpId" element={reviewer(<ReviewDetail />)} />

        {/* Both sides */}
        <Route path="/" element={<DashboardHome />} />
        <Route path="/notifications" element={notified(<Notifications />)} />
        {/* The dashboard has always lived at "/". */}
        <Route path="/home" element={<Navigate to="/" replace />} />
        <Route path="/drafts" element={<Navigate to="/dmps" replace />} />
        <Route path="/projects" element={plans(<Projects />)} />
        <Route path="/projects/:projectId" element={plans(<ProjectDetail />)} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/help" element={<HelpGuide />} />

        {/* 404 route */}
        <Route
          path="*"
          element={
            <div className="flex h-screen flex-col items-center justify-center gap-3">
              <p>{say("frame.notFound")}</p>
              <BackLink to="/" className="ml-0 self-center">
                {say("nav.dashboard")}
              </BackLink>
            </div>
          }
        />
      </Routes>
    </React.Suspense>
  );
};

export default AppRoutes;
