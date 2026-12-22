import React from "react";
import { errorText } from "@/api/errorText";
import { useT, type MessageKey } from "@/i18n";
import { useDates } from "@/i18n/dates";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { Bell, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-provider";
import { useNotificationStore } from "@/store/notificationStore";
import { useCurrentUser } from "@/store/authStore";
import { toastForSession } from "@/store/toastStore";
import { isReviewer } from "@/config/roles";
import type { Notification } from "@/types/notification";
import { cn } from "@/utils/cn";
import {
  notificationIcon,
  notificationTone,
} from "@/config/notification-style";
import { planPath } from "@/routes/planRoutes";

export const Notifications: React.FC = () => {
  const say = useT();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const dates = useDates();
  const user = useCurrentUser();
  // The server only ever lists the signed-in person's own.
  const notifications = useNotificationStore((s) => s.notifications);
  const status = useNotificationStore((s) => s.status);
  const unread = useNotificationStore((s) => s.unread);
  const load = useNotificationStore((s) => s.load);
  const markRead = useNotificationStore((s) => s.markRead);
  const markAll = useNotificationStore((s) => s.markAllRead);
  const removeOne = useNotificationStore((s) => s.remove);
  const clearAll = useNotificationStore((s) => s.clearAll);

  React.useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  // Something thrown that isn't an error gives no reason to show.
  const failed = (title: MessageKey) => {
    const toast = toastForSession();
    return (err: unknown) =>
      toast({
        title: { key: title },
        description: err instanceof Error ? errorText(err).message : undefined,
        variant: "destructive",
      });
  };
  const markAllRead = () =>
    void markAll().catch(failed("notifications.markFailed"));
  const remove = (id: string) =>
    void removeOne(id).catch(failed("notifications.removeFailed"));

  // Newest first, whatever order the store happens to hold them in.
  const ordered = React.useMemo(
    () =>
      [...notifications].sort(
        (a, b) => b.created_at.getTime() - a.created_at.getTime(),
      ),
    [notifications],
  );

  // The server links to a plan (`/dmps/:id`); each side has its own page
  // for one: reviewers review it, its author follows its status.
  const open = (notification: Notification) => {
    void markRead(notification.notification_id as string);
    const dmpId =
      notification.dmp_id ?? notification.link?.match(/^\/dmps\/([^/]+)/)?.[1];
    if (dmpId) {
      if (isReviewer(user?.role)) navigate(`/review/${dmpId}`);
      else navigate(planPath(dmpId, "status"));
      return;
    }
    if (notification.project_id) navigate(`/projects/${notification.project_id}`);
  };

  const handleClearAll = async () => {
    const ok = await confirm({
      title: say("notifications.clear.title"),
      description: say("notifications.clear.body"),
      confirmLabel: say("notifications.clearAll"),
      cancelLabel: say("notifications.clear.keep"),
    });
    if (ok) void clearAll().catch(failed("notifications.clearFailed"));
  };

  return (
    <>
      <Helmet>
        <title>{say("notifications.pageTitle")}</title>
      </Helmet>

      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {say("notifications.title")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {unread > 0
                ? say("notifications.unreadOf", {
                    unread,
                    total: notifications.length,
                  })
                : say(
                    notifications.length === 1
                      ? "notifications.allReadOne"
                      : "notifications.allReadOther",
                    { total: notifications.length },
                  )}
            </p>
          </div>
          {notifications.length > 0 && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={markAllRead}
                disabled={unread === 0}
              >
                {say("notifications.markAllRead")}
              </Button>
              <Button variant="ghost" size="sm" onClick={handleClearAll}>
                {say("notifications.clearAll")}
              </Button>
            </div>
          )}
        </div>

        {status === "loading" ? (
          <p className="py-10 text-center text-sm text-muted-foreground" role="status">
            {say("notifications.loading")}
          </p>
        ) : status === "error" && notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={say("notifications.loadFailed")}
            description={say("notifications.loadFailedBody")}
            action={
              <Button variant="outline" size="sm" onClick={() => void load().catch(() => undefined)}>
                {say("notifications.tryAgain")}
              </Button>
            }
          />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={say("notifications.empty")}
            description={say("notifications.emptyBody")}
          />
        ) : (
          <ul className="space-y-3">
            {ordered.map((notification) => {
              const Icon = notificationIcon(notification.type);
              const title =
                notification.type === "rdm_sync_failed"
                  ? say("notifications.rdmSyncFailed")
                  : notification.title;
              const isUnread = !notification.read_at;

              return (
                <li key={notification.notification_id}>
                  <div
                    className={cn(
                      "flex items-start gap-3 rounded-lg border p-4 transition-colors",
                      isUnread ? "bg-card" : "bg-muted/30",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                        notificationTone(notification.type),
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    <button
                      type="button"
                      onClick={() => open(notification)}
                      className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="flex items-center gap-2">
                        <p
                          className={cn(
                            "truncate",
                            isUnread ? "font-semibold" : "font-medium",
                          )}
                        >
                          {title}
                        </p>
                        {isUnread && (
                          <span
                            className="h-2 w-2 shrink-0 rounded-full bg-primary"
                            aria-label={say("notifications.unread")}
                          />
                        )}
                      </div>
                      {notification.message && (
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {notification.message}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {dates.ago(notification.created_at)}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        remove(notification.notification_id as string)
                      }
                      aria-label={say("notifications.dismiss", {
                        title,
                      })}
                      className="rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
};
