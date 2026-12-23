import React from "react";
import { ExternalLink } from "lucide-react";
import { errorText } from "@/api/errorText";
import { ApiError } from "@/api/http";
import { NOTHING_TO_SEND, getRdmSync, requestRdmSync } from "@/api/rdmApi";
import { Button } from "@/components/ui/button";
import { isResearcher, isReviewer } from "@/config/roles";
import { currentSession, isCurrentSession } from "@/config/current-user";
import { messageText, useT, type Message } from "@/i18n";
import { useDates } from "@/i18n/dates";
import type { RdmSync } from "@/schemas/rdm";
import { useCurrentUser } from "@/store/authStore";
import { toastForSession, type ToastInput } from "@/store/toastStore";

export const RDM_POLL_MS = 12_000;

type View =
  | { kind: "loading" }
  | { kind: "loadFailed" }
  | { kind: "nothingToSend" }
  | { kind: "sync"; sync: RdmSync };

type Ask =
  | { kind: "idle" }
  | { kind: "asking" }
  | { kind: "notAllowed" }
  | { kind: "failed"; detail: Message };

const isOnItsWay = (sync: RdmSync) =>
  sync.status === "queued" || sync.status === "sending";

const arrivalToast = (
  before: RdmSync | undefined,
  now: RdmSync,
): ToastInput | undefined => {
  if (!before || !isOnItsWay(before)) return undefined;
  if (now.status === "synced") return { title: { key: "rdm.toast.sent" } };
  if (now.status === "failed")
    return { title: { key: "rdm.toast.failed" }, variant: "destructive" };
  return undefined;
};

const isNotTheCommitteesPlan = (err: unknown) =>
  err instanceof ApiError &&
  err.status === 403 &&
  err.code === "plan_not_reviewable";

export const RdmSyncPanel: React.FC<{ dmpId: string }> = ({ dmpId }) => (
  <PlanRdmSync key={dmpId} dmpId={dmpId} />
);

const PlanRdmSync: React.FC<{ dmpId: string }> = ({ dmpId }) => {
  const say = useT();
  const dates = useDates();
  const role = useCurrentUser()?.role;
  const [view, setView] = React.useState<View>({ kind: "loading" });
  const [ask, setAsk] = React.useState<Ask>({ kind: "idle" });
  const [follow, setFollow] = React.useState<{
    round: number;
    from?: RdmSync;
  }>({ round: 0 });
  const onScreen = React.useRef(true);
  const lastSeen = React.useRef<RdmSync | undefined>(undefined);

  React.useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
    };
  }, []);

  React.useEffect(() => {
    const session = currentSession();
    const toast = toastForSession();
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stillWanted = () => live && isCurrentSession(session);
    const show = (sync: RdmSync) => {
      const arrived = arrivalToast(lastSeen.current, sync);
      lastSeen.current = sync;
      if (arrived) toast(arrived);
      setView({ kind: "sync", sync });
      if (isOnItsWay(sync)) timer = setTimeout(check, RDM_POLL_MS);
    };
    const check = (first = false) =>
      void getRdmSync(dmpId).then(
        (sync) => {
          if (stillWanted()) show(sync);
        },
        () => {
          if (!stillWanted()) return;
          if (first) setView({ kind: "loadFailed" });
          else timer = setTimeout(check, RDM_POLL_MS);
        },
      );
    if (follow.from) show(follow.from);
    else {
      setView({ kind: "loading" });
      check(true);
    }
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [dmpId, follow]);

  const allowedToSend =
    (isResearcher(role) || isReviewer(role)) && ask.kind !== "notAllowed";

  const sendAgain = async () => {
    if (ask.kind === "asking") return;
    const session = currentSession();
    const toast = toastForSession();
    const stillWanted = () => onScreen.current && isCurrentSession(session);
    setAsk({ kind: "asking" });
    try {
      const answer = await requestRdmSync(dmpId);
      if (!stillWanted()) return;
      setAsk({ kind: "idle" });
      if (answer === NOTHING_TO_SEND) setView({ kind: "nothingToSend" });
      else {
        toast({ title: { key: "rdm.toast.sending" } });
        setFollow((f) => ({ round: f.round + 1, from: answer }));
      }
    } catch (err) {
      if (!stillWanted()) return;
      const notAllowed = isNotTheCommitteesPlan(err);
      const detail: Message = notAllowed
        ? { key: "rdm.notAllowed" }
        : errorText(err).message;
      toast({
        title: { key: "rdm.toast.sendFailed" },
        description: detail,
        variant: "destructive",
      });
      setAsk(notAllowed ? { kind: "notAllowed" } : { kind: "failed", detail });
    }
  };

  const sync = view.kind === "sync" ? view.sync : undefined;

  return (
    <section
      aria-label={say("rdm.label")}
      aria-busy={view.kind === "loading"}
      data-rdm-status={sync?.status ?? view.kind}
      className="rounded-lg border bg-card p-5 text-left"
    >
      <h2 className="text-sm font-semibold">{say("rdm.heading")}</h2>

      {view.kind === "loading" && (
        <p className="mt-1 text-xs text-muted-foreground" role="status">
          {say("rdm.loading")}
        </p>
      )}

      {view.kind === "loadFailed" && (
        <div className="mt-1 space-y-2">
          <p className="text-xs text-destructive" role="alert">
            {say("rdm.loadFailed")}
          </p>
          <Button
            variant="outline"
            size="sm"
            data-rdm-action="reload"
            onClick={() => setFollow((f) => ({ round: f.round + 1 }))}
          >
            {say("rdm.tryAgain")}
          </Button>
        </div>
      )}

      {(view.kind === "nothingToSend" || sync?.status === "not_queued") && (
        <p className="mt-1 text-xs text-muted-foreground">
          {say("rdm.notQueued")}
        </p>
      )}

      {sync && isOnItsWay(sync) && (
        <div className="mt-1 space-y-1 text-xs text-muted-foreground">
          <p role="status">
            {sync.version_number === null
              ? say(
                  sync.status === "queued"
                    ? "rdm.queuedPlan"
                    : "rdm.sendingPlan",
                )
              : say(sync.status === "queued" ? "rdm.queued" : "rdm.sending", {
                  number: sync.version_number,
                })}
          </p>
          {sync.attempts > 0 && sync.next_attempt_at !== null && (
            <p>
              {say("rdm.retry", {
                attempts: sync.attempts,
                max: sync.max_attempts,
                when: dates.ago(new Date(sync.next_attempt_at)),
              })}
            </p>
          )}
          {!sync.worker_enabled && <p>{say("rdm.workerOff")}</p>}
        </div>
      )}

      {sync?.status === "synced" && (
        <div className="mt-1 space-y-2 text-xs text-muted-foreground">
          <p>
            {say("rdm.syncedNoDate", {
              number: sync.synced_version ?? sync.version_number ?? "",
            })}
          </p>
          {sync.synced_at !== null && (
            <p data-rdm-last-sent="">
              {say("rdm.lastSent", {
                number: sync.synced_version ?? sync.version_number ?? "",
                date: dates.date(new Date(sync.synced_at), "dayMonthYearTime"),
              })}
            </p>
          )}
          {sync.version_number !== null &&
            sync.synced_version !== null &&
            sync.version_number > sync.synced_version && (
              <p>{say("rdm.newerWaiting", { number: sync.version_number })}</p>
            )}
          {sync.rdm_url !== null && (
            <a
              href={sync.rdm_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              {say("rdm.open")}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {sync?.status === "failed" && view.kind === "sync" && (
        <p className="mt-1 text-xs text-destructive" role="alert">
          {say("rdm.failed")}
        </p>
      )}

      {sync &&
        sync.last_error !== null &&
        (sync.status === "failed" || sync.status === "queued") && (
          <p className="mt-1 break-words text-xs text-muted-foreground">
            {say("rdm.lastError")}{" "}
            <code className="rounded bg-muted px-1 py-0.5">
              {sync.last_error}
            </code>
          </p>
        )}

      {ask.kind === "notAllowed" && (
        <p className="mt-2 text-xs text-muted-foreground" role="status">
          {say("rdm.notAllowed")}
        </p>
      )}

      {ask.kind === "failed" && (
        <p className="mt-2 text-xs text-destructive" role="alert">
          {say("rdm.sendFailed")} {messageText(ask.detail, say)}
        </p>
      )}

      {sync?.status === "failed" && allowedToSend && (
        <Button
          className="mt-3"
          variant="outline"
          size="sm"
          data-rdm-action="send"
          disabled={ask.kind === "asking"}
          onClick={() => void sendAgain()}
        >
          {ask.kind === "asking" ? say("rdm.asking") : say("rdm.sendAgain")}
        </Button>
      )}
    </section>
  );
};
