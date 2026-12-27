import {
  onSessionExpired,
  RequestError,
  setAccessToken,
} from "@/api/backend/http";
import { sessionApi, type Session } from "@/api/backend/resources";
import type { Registration } from "@/schemas/user";
import {
  installAuthBackend,
  useAuthStore,
  type AuthResult,
} from "@/store/authStore";
import {
  forgetLocalWork,
  installPlanSync,
  loadWork,
  saveEverything,
} from "@/store/planSync";
import { useQuotaStore } from "@/store/quotaStore";
import { useToastStore } from "@/store/toastStore";
import type { User } from "@/types/user";

const toast = (
  ...args: Parameters<ReturnType<typeof useToastStore.getState>["toast"]>
) => useToastStore.getState().toast(...args);

const load = async (user: User) => {
  try {
    await loadWork(user);
  } catch (err) {
    toast({
      title: "Couldn't load your work",
      description: err instanceof Error ? err.message : undefined,
      variant: "destructive",
      action: { label: "Try again", onClick: () => void load(user) },
    });
  }
};

const enter = async ({ access_token, user }: Session) => {
  setAccessToken(access_token);
  await load(user);
  useAuthStore.setState({ userId: user.user_id as string });
  void useQuotaStore.getState().refresh();
};

const failure = (err: unknown): AuthResult => {
  if (!(err instanceof RequestError)) throw err;
  if (err.code === "email_taken")
    return { ok: false, field: "email", error: err.message };
  const field = err.param === "/email" ? "email" : "username";
  return { ok: false, field, error: err.message };
};

const leave = async () => {
  try {
    await sessionApi.signOut();
  } catch {
    // The cookie outlives a sign-out the server never heard; say so.
    toast({
      title: "Signed out on this screen only",
      description: "The server couldn't be reached to end the session.",
      variant: "destructive",
    });
  }
  setAccessToken(null);
  useAuthStore.setState({ userId: null });
  useQuotaStore.setState({ quota: null, status: "idle" });
  forgetLocalWork();
};

/** Connects the stores to the backend and picks up an earlier session. */
export const startBackendSession = async () => {
  installAuthBackend({
    signIn: async (username: string, password: string) => {
      try {
        await enter(await sessionApi.signIn(username, password));
        return { ok: true };
      } catch (err) {
        return failure(err);
      }
    },
    register: async (form: Registration) => {
      try {
        await enter(await sessionApi.register(form));
        return { ok: true };
      } catch (err) {
        return failure(err);
      }
    },
    logout: async () => {
      if (await saveEverything()) return leave();
      toast({
        title: "Some edits aren't saved yet",
        description: "Signing out now would lose them.",
        variant: "destructive",
        action: { label: "Sign out anyway", onClick: () => void leave() },
      });
    },
  });
  installPlanSync();
  onSessionExpired(() => {
    if (!useAuthStore.getState().userId) return;
    setAccessToken(null);
    useAuthStore.setState({ userId: null });
    toast({
      title: "Your session ended",
      description: "Sign in again. Unsaved edits are kept in this browser.",
    });
  });

  if (!useAuthStore.getState().userId) return;
  try {
    await enter(await sessionApi.restore());
  } catch (err) {
    if (err instanceof RequestError && err.status === 401) {
      useAuthStore.setState({ userId: null });
      return;
    }
    toast({
      title: "Couldn't reach the server",
      description: "You're seeing this browser's copy. Reload to try again.",
      variant: "destructive",
    });
  }
};
