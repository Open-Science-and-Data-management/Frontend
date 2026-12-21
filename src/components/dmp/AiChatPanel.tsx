import React from "react";
import {
  X,
  Send,
  Sparkles,
  Loader2,
  Eraser,
  Square,
  RotateCcw,
  MessageSquare,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatProposalCard } from "@/components/dmp/ChatProposalCard";
import { Input } from "@/components/ui/input";
import { matchPath, useLocation } from "react-router-dom";
import { estimateTurn, useChatStore } from "@/store/chatStore";
import {
  NO_ENTRIES,
  scopeKey,
  useAiThread,
  type ThreadEntry,
  type ThreadTurn,
} from "@/store/aiThread";
import { AiEventRow } from "@/components/dmp/AiEventRow";
import { AiImproveForm } from "@/components/dmp/AiImproveForm";
import { useConfirm } from "@/components/ui/confirm-provider";
import { hasClearableChat } from "@/store/threadRetention";
import { describeOutcome } from "@/store/chatTools";
import { useDmpStore } from "@/store/dmpStore";
import { useRoutePlanId } from "@/routes/planRoutes";
import { formatTokensLeft, useQuotaStore } from "@/store/quotaStore";
import { cn } from "@/utils/cn";
import { Markdown } from "@/components/ui/markdown";
import { turnWords } from "@/components/dmp/chatWords";
import { useLocale, useT, valueText, type MessageKey } from "@/i18n";

// Kept in step with what the assistant can actually answer, so a suggestion
// never leads to the "I can only answer from this plan" fallback. Asked in
// the words shown, so the question in the thread reads as the one chosen.
const SUGGESTIONS: MessageKey[] = [
  "chat.ask.summarise",
  "chat.ask.needed",
  "chat.ask.protection",
  "chat.ask.retention",
];

type Mode = "chat" | "improve";

const MODES: { id: Mode; label: MessageKey; icon: typeof MessageSquare }[] = [
  { id: "chat", label: "chat.mode.chat", icon: MessageSquare },
  { id: "improve", label: "chat.mode.improve", icon: Wand2 },
];

interface AiChatPanelProps {
  open: boolean;
  onClose: () => void;
}

export const AiChatPanel: React.FC<AiChatPanelProps> = ({ open, onClose }) => {
  const say = useT();
  const locale = useLocale();
  const {
    isThinking,
    pendingTicket,
    send,
    stop,
    clear,
    acceptProposal,
    rejectProposal,
    acceptAll,
  } = useChatStore();
  const tokensLeft = useQuotaStore((s) => s.tokensLeft());
  const hasDraft = useDmpStore((s) =>
    Boolean(s.draft.title || s.draft.description),
  );
  const planTitle = useDmpStore((s) => s.draft.title);
  // The thread shown, and every action from it, is the plan on screen's
  // (its URL's): never the editor's, never a fallback (F5 layer 2).
  const dmpId = useRoutePlanId();
  // One thread per plan: whatever the AI did to this plan, wherever it was
  // triggered from, shows up here.
  const entries = useAiThread((s) =>
    dmpId ? (s.threads[scopeKey(dmpId)] ?? NO_ENTRIES) : NO_ENTRIES,
  );
  const paging = useAiThread((s) =>
    dmpId ? s.paging[scopeKey(dmpId)] : undefined,
  );
  const loadThread = useAiThread((s) => s.load);
  const loadEarlier = useAiThread((s) => s.loadEarlier);
  const { pathname, search } = useLocation();
  // The assistant answers about the plan on screen, so it says which one.
  const section = matchPath("/dmp/:dmpId/edit", pathname) !== null
    ? (new URLSearchParams(search).get("section") ?? "general")
    : undefined;
  const [value, setValue] = React.useState("");
  const [mode, setMode] = React.useState<Mode>("chat");
  const confirm = useConfirm();
  // A reply on its way for another plan is that plan's business; here it
  // only blocks a second request, which the store can't run alongside.
  const thinkingHere = useAiThread((s) =>
    pendingTicket && dmpId
      ? s.resolve(pendingTicket) === scopeKey(dmpId)
      : false,
  );
  const endRef = React.useRef<HTMLDivElement>(null);

  // The thread lives on the server; this plan's newest page comes in once.
  React.useEffect(() => {
    if (dmpId) void loadThread(dmpId);
  }, [loadThread, dmpId]);

  // Follows new entries only: older ones loaded above shouldn't yank the
  // view down to the bottom.
  const newestId = entries.at(-1)?.id;
  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [newestId, isThinking, mode]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const left = say("quota.tokensLeft", {
    left: formatTokensLeft(tokensLeft, locale),
  });

  // Only the chat goes. What the AI did to the plan, and every change that
  // was accepted, stays with it (see `keptOnClear`).
  const confirmClear = async () => {
    const waiting = entries.reduce(
      (n, e) =>
        e.kind === "event"
          ? n
          : n +
            ((e as ThreadTurn).proposals ?? []).filter(
              (p) => p.status === "pending",
            ).length,
      0,
    );
    const ok = await confirm({
      title: say("chat.clear.title"),
      description: `${
        waiting
          ? `${say(
              waiting === 1
                ? "chat.clear.waitingOne"
                : "chat.clear.waitingOther",
              { count: waiting },
            )} `
          : ""
      }${say("chat.clear.body")}`,
      confirmLabel: say("chat.clear.confirm"),
      cancelLabel: say("chat.clear.keep"),
    });
    if (ok) clear(dmpId);
  };

  const submit = async (text: string) => {
    setValue("");
    await send(dmpId, text, { section });
  };

  return (
    <aside
      aria-label={say("chat.panel")}
      // Full height on the right: from xl the shell reserves a column for it,
      // so it reads as part of the layout rather than a sheet thrown over it.
      // Below that it is a sheet, so it goes over the app header too, or the
      // header would cover its close button.
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col border-l bg-card shadow-xl xl:z-30 xl:shadow-none"
    >
      {/* h-16 so its bottom border lines up with the app header's. */}
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-ai" />
          <div className="min-w-0">
            <h2 className="font-semibold leading-none">{say("chat.title")}</h2>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {planTitle || say("chat.untitledPlan")}
              {/* In English, the section's id, as it has always read. */}
              {section
                ? ` · ${locale === "en" ? section : valueText("section", section, say)}`
                : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {hasClearableChat(entries) && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              aria-label={say("chat.clear")}
              onClick={confirmClear}
            >
              <Eraser className="h-4 w-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label={say("chat.close")}
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* One door to the AI in the editor: asking and reworking share it,
          and both answer into the same thread. */}
      <div
        role="tablist"
        aria-label={say("chat.mode")}
        className="flex shrink-0 gap-1 border-b px-3 py-2"
      >
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={mode === m.id}
            onClick={() => setMode(m.id)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              mode === m.id
                ? "bg-ai-subtle font-medium text-ai"
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <m.icon className="h-3.5 w-3.5" />
            {say(m.label)}
          </button>
        ))}
      </div>

      {mode === "improve" ? (
        <AiImproveForm onDone={() => setMode("chat")} />
      ) : (
        <>
          <div
            className="flex-1 space-y-3 overflow-y-auto p-4"
            aria-live="polite"
          >
            {paging?.hasMore && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-muted-foreground"
                isLoading={paging.loading}
                onClick={() => dmpId && void loadEarlier(dmpId)}
              >
                {say("chat.earlier")}
              </Button>
            )}
            {/* The panel only exists in the editor, so there's always a plan,
            even one that's still blank and unsaved. */}
            {entries.length === 0 && !paging?.loading && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {say(hasDraft ? "chat.intro.plan" : "chat.intro.blank")}{" "}
                  {say("chat.intro.rule")}
                </p>
                <div className="flex flex-col gap-1.5">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => submit(say(s))}
                      className="rounded-md border px-3 py-2 text-left text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {say(s)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {entries.map((entry: ThreadEntry) => {
              if (entry.kind === "event") {
                return <AiEventRow key={entry.id} event={entry} />;
              }
              const m = entry as ThreadTurn;
              const pending = (m.proposals ?? []).filter(
                (p) => p.status === "pending",
              );
              const outcome = describeOutcome(m.proposals, locale);

              return (
                <div key={m.id} className="space-y-2">
                  <div
                    className={cn(
                      "flex",
                      m.kind === "user" ? "justify-end" : "justify-start",
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                        // Replies are markdown; everything else is as typed.
                        !(m.kind === "assistant" && !m.failed) &&
                          "whitespace-pre-line",
                        m.kind === "user"
                          ? "bg-primary text-primary-foreground"
                          : m.failed
                            ? "border border-destructive/40 bg-destructive/10 text-destructive"
                            : m.stopped
                              ? "bg-muted italic text-muted-foreground"
                              : outcome
                                ? "bg-muted text-muted-foreground"
                                : "bg-muted",
                      )}
                    >
                      {m.kind === "assistant" && !m.failed ? (
                        <Markdown>{turnWords(m, locale)}</Markdown>
                      ) : (
                        turnWords(m, locale)
                      )}
                      {m.failed?.retryable && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="mt-2 h-7"
                          disabled={isThinking}
                          onClick={() => send(dmpId, m.failed!.request, { section })}
                        >
                          <RotateCcw className="mr-1.5 h-3 w-3" />
                          {say("chat.tryAgain")}
                        </Button>
                      )}
                      {m.kind === "assistant" &&
                        m.token_count !== undefined && (
                          <span className="mt-1 block text-[11px] text-muted-foreground">
                            {say("chat.tokens", {
                              count: m.token_count.toLocaleString(),
                            })}
                          </span>
                        )}
                    </div>
                  </div>

                  {/* Refusals are shown, not hidden — the reason is the point. */}
                  {(m.rejections ?? []).map((r, i) => (
                    <div
                      key={`${m.id}-r${i}`}
                      className="rounded-md border border-warn/40 bg-warn-subtle/40 p-2 text-xs text-warn"
                    >
                      <span className="font-medium">{r.label}:</span> {r.reason}
                    </div>
                  ))}

                  {(m.proposals ?? []).map((p) => (
                    <ChatProposalCard
                      key={p.id}
                      proposal={p}
                      onAccept={() => acceptProposal(dmpId, m.id, p.id)}
                      onReject={() => rejectProposal(dmpId, m.id, p.id)}
                    />
                  ))}

                  {outcome && (
                    <p className="text-xs text-muted-foreground">
                      {say("chat.decided", { outcome })}
                    </p>
                  )}

                  {pending.length > 1 && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={() => acceptAll(dmpId, m.id)}
                    >
                      {say("chat.acceptAll", { count: pending.length })}
                    </Button>
                  )}
                </div>
              );
            })}

            {isThinking && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {say(thinkingHere ? "chat.thinking" : "chat.thinkingElsewhere")}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            className="space-y-2 border-t p-3"
            onSubmit={(e) => {
              e.preventDefault();
              submit(value);
            }}
          >
            <div className="flex gap-2">
              <Input
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={say(
                  hasDraft ? "chat.placeholder.plan" : "chat.placeholder.blank",
                )}
                aria-label={say("chat.message")}
                disabled={isThinking}
              />
              {isThinking ? (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={say("chat.stop")}
                  title={say("chat.stop")}
                  onClick={stop}
                >
                  <Square className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  variant="ai"
                  size="icon"
                  aria-label={say("chat.send")}
                  disabled={!value.trim()}
                >
                  <Send className="h-4 w-4" />
                </Button>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {value.trim()
                ? say("chat.cost", {
                    cost: estimateTurn(value).toLocaleString(),
                    left,
                  })
                : left}
            </p>
          </form>
        </>
      )}
    </aside>
  );
};
