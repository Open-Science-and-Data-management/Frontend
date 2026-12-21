import React from "react";
import { Navbar } from "@/components/ui/navbar";
import { Sidebar } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/toast";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { cn } from "@/utils/cn";
import { QuotaBar } from "@/components/ui/quota-indicator";
import { useCurrentUser } from "@/store/authStore";
import { useQuotaStore } from "@/store/quotaStore";
import { useAssistantStore } from "@/store/assistantStore";
import { currentSession, isCurrentSession } from "@/config/current-user";
import { hasNotifications, isResearcher } from "@/config/roles";
import { loadAccountData } from "@/store/serverSync";
import { startPolling } from "@/store/notificationStore";
import { useToastStore } from "@/store/toastStore";
import { errorText } from "@/api/errorText";
import type { Message } from "@/i18n";

const SIDEBAR_KEY = "sidebar-collapsed";

interface MainLayoutProps {
  children: React.ReactNode;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  // The token budget is for drafting: only researchers have one to show.
  const user = useCurrentUser();
  const drafts = isResearcher(user?.role);
  // The plan editor docks the assistant; the shell only makes room for it.
  const chatOpen = useAssistantStore((s) => s.open);
  // The budget is the signed-in account's, read from the server — on sign-in
  // and whenever the account changes, then after every AI call.
  React.useEffect(() => {
    // Never show one account's budget to the next.
    useQuotaStore.setState({ quota: null, status: "idle" });
    if (user?.user_id) void useQuotaStore.getState().refresh();
  }, [user?.user_id]);
  // Everything on screen comes from the server: loaded for whoever signs
  // in, so one account never sees the last one's, and kept fresh by polling
  // notifications while they're here (admin has none to ask for).
  const toast = useToastStore((s) => s.toast);
  const [loadError, setLoadError] = React.useState<Message | null>(null);
  const load = React.useCallback(() => {
    setLoadError(null);
    const session = currentSession();
    loadAccountData().catch((err) => {
      // Asked for someone who has signed out since: not theirs to see.
      if (isCurrentSession(session)) setLoadError(errorText(err).message);
    });
  }, []);
  React.useEffect(() => {
    if (!user?.user_id) return;
    load();
  }, [user?.user_id, load]);
  const notified = hasNotifications(user?.role);
  React.useEffect(() => {
    if (user?.user_id && notified) return startPolling();
  }, [user?.user_id, notified]);
  React.useEffect(() => {
    if (loadError)
      toast({
        title: { key: "frame.loadFailed" },
        description: loadError,
        variant: "destructive",
        action: { label: { key: "frame.tryAgain" }, onClick: load },
      });
  }, [loadError, load, toast]);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(
    () => localStorage.getItem(SIDEBAR_KEY) === "true",
  );

  const toggleSidebar = () =>
    setSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_KEY, String(next));
      return next;
    });

  return (
    <ConfirmProvider>
      <div className="min-h-dvh bg-background">
        {/* One column for the whole app, so the header, sidebar, content and
            footer share an edge instead of each finding their own. */}
        <div
          className={cn(
            "flex min-h-dvh flex-col transition-[margin] duration-200",
            chatOpen && "xl:mr-96",
          )}
        >
          <Navbar
            onMenuClick={() => setMobileNavOpen(true)}
            onToggleSidebar={toggleSidebar}
            sidebarCollapsed={sidebarCollapsed}
          >
            {drafts && <QuotaBar />}
          </Navbar>

          <div className="flex flex-1">
            <Sidebar
              open={mobileNavOpen}
              onClose={() => setMobileNavOpen(false)}
              collapsed={sidebarCollapsed}
            />
            <main className="min-w-0 flex-1">
              <div className="mx-auto w-full max-w-7xl px-6 py-6">
                {children}
              </div>
            </main>
          </div>

          <footer className="border-t py-4">
            <div className="mx-auto w-full max-w-7xl px-6 text-center text-sm text-muted-foreground">
              <p>© {new Date().getFullYear()} DMP-Researcher · MIT License</p>
            </div>
          </footer>
        </div>

        <Toaster />
      </div>
    </ConfirmProvider>
  );
};
