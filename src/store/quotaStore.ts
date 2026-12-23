import { create } from "zustand";
import { z } from "zod";
import { getLocale, translateIn, type Locale } from "@/i18n";
import type { AiQuota } from "@/api/aiContract";
import { http } from "@/api/http";
import {
  currentSession,
  isCurrentSession,
  onSessionChange,
} from "@/config/current-user";

const quotaAnswerSchema = z.object({
  limit: z.number().int().nonnegative(),
  used: z.number().int().nonnegative(),
  resets_at: z.string().datetime({ offset: true }).nullable().optional(),
});

/** `GET /ai/quota`. A limit of 0 means no limit. */
const fetchQuota = async (): Promise<AiQuota> => {
  const q = quotaAnswerSchema.parse(await http.get<unknown>("/ai/quota"));
  return {
    limit: q.limit,
    used: q.used,
    resets_at: q.resets_at ? new Date(q.resets_at) : null,
  };
};

/**
 * The AI budget as the server last reported it. The server is the source of
 * truth — it enforces the limit and counts what each call cost — so this is
 * never added to locally; it's refreshed after every AI call instead. Not
 * persisted: a stale number from last week is worse than "loading".
 */
interface QuotaState {
  quota: AiQuota | null;
  status: "idle" | "loading" | "ready" | "error";
  refresh: () => Promise<void>;
  /** Null until the server has answered. */
  tokensLeft: () => number | null;
  /**
   * A pre-flight hint so the UI can explain before a call is refused. The
   * server decides; with no figure yet, the call is let through to it.
   */
  hasTokensFor: (cost: number) => boolean;
}

/** The read running, for the session that asked (audit F-2). */
let inFlight: { session: number; run: Promise<void> } | null = null;

export const useQuotaStore = create<QuotaState>()((set, get) => ({
  quota: null,
  status: "idle",

  refresh: () => {
    // Several AI calls finishing together need one answer, not several.
    // Someone who signed in since gets their own read, not the last one's.
    const session = currentSession();
    if (inFlight?.session === session) return inFlight.run;
    const entry = { session } as { session: number; run: Promise<void> };
    entry.run = (async () => {
      set((s) => ({ status: s.quota ? s.status : "loading" }));
      try {
        const quota = await fetchQuota();
        if (isCurrentSession(session)) set({ quota, status: "ready" });
      } catch {
        if (isCurrentSession(session)) set({ status: "error" });
      } finally {
        if (inFlight === entry) inFlight = null;
      }
    })();
    inFlight = entry;
    return entry.run;
  },

  tokensLeft: () => {
    const q = get().quota;
    if (!q) return null;
    // No limit: nothing to count down from.
    return q.limit === 0
      ? Number.POSITIVE_INFINITY
      : Math.max(0, q.limit - q.used);
  },

  hasTokensFor: (cost) => {
    const left = get().tokensLeft();
    return left === null || left >= cost;
  },
}));

/**
 * Tokens left, in words ("1,200" · "Unlimited" · "ไม่จำกัด"); nothing to
 * claim while the server hasn't said. Only the words follow the language:
 * the value counted with (tokensLeft) stays a number.
 */
export const formatTokensLeft = (
  left: number | null,
  locale: Locale = getLocale(),
) =>
  left === null
    ? "…"
    : left === Number.POSITIVE_INFINITY
      ? translateIn(locale, "quota.unlimited")
      : left.toLocaleString();

onSessionChange(() => useQuotaStore.setState({ quota: null, status: "idle" }));
