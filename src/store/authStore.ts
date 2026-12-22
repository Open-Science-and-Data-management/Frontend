import { create } from "zustand";
import { persist } from "zustand/middleware";
import { jsonStorage, storageKey } from "@/store/persist";
import { useProjectStore } from "@/store/projectStore";
import {
  currentSession,
  isCurrentSession,
  setSessionUserId,
} from "@/config/current-user";
import type { Registration } from "@/schemas/user";
import type { User } from "@/types/user";
import { authApi } from "@/api/authApi";
import {
  ApiError,
  configureHttp,
  refreshSession,
  tabUserId,
  type Session,
} from "@/api/http";
import { errorText } from "@/api/errorText";
import type { Message } from "@/i18n";

/**
 * Who is signed in. Accounts live on the server: sign-in and sign-up get a
 * session there (a short-lived access token held in memory by the HTTP
 * client, and an httpOnly refresh cookie the browser keeps). Only the user's
 * own record is remembered here, so the app can show who's signed in while
 * it checks the session again after a reload.
 */

/**
 * How a sign-in or sign-up went. `error` is a message for the form to put
 * into words (in the language chosen while it shows), or the server's own
 * reason where the app has no words for it.
 */
export type AuthResult =
  { ok: true } | { ok: false; error: Message; field?: "username" | "email" };

/** Deliberately the same message either way: don't reveal which usernames exist. */
const BAD_SIGN_IN: AuthResult = {
  ok: false,
  error: { key: "auth.badSignIn" },
};

/** A failed sign-in or sign-up, as a message for the form. */
const failure = (err: unknown): AuthResult => {
  if (!(err instanceof ApiError))
    return { ok: false, error: { key: "auth.failed" } };
  switch (err.code) {
    case "invalid_credentials":
      return BAD_SIGN_IN;
    case "username_taken":
      return {
        ok: false,
        field: "username",
        error: { key: "auth.usernameTaken" },
      };
    case "email_taken":
      return {
        ok: false,
        field: "email",
        error: { key: "auth.emailTaken" },
      };
    default:
      return { ok: false, error: errorText(err).message };
  }
};

interface AuthState {
  userId: string | null;
  /** The signed-in user's own record, as the server last returned it. */
  user: User | null;
  /**
   * A tab opened anew, until the server confirms who is signed in on it: the
   * person remembered may be someone else by now, so nothing of theirs shows.
   */
  checking: boolean;
  /** The check got no answer in time: the tab offers to try again. */
  checkFailed: boolean;
  /** Asks the server again who this tab is. */
  checkAgain: () => void;
  /** Gives up on the check and goes to sign in: nothing remembered changes. */
  signInInstead: () => void;
  signIn: (username: string, password: string) => Promise<AuthResult>;
  /** Creates a researcher account and signs it in. */
  register: (form: Registration) => Promise<AuthResult>;
  /** Re-reads the signed-in user (`GET /users/me`); signs out if the session's gone. */
  restore: () => Promise<void>;
  setUser: (user: User) => void;
  logout: () => void;
}

/**
 * What's kept in localStorage between visits: enough to draw the header
 * until `restore()` re-reads the profile. Contact details (email, phone,
 * ORCID, affiliation, address) and quota stay in memory only: any script on
 * the page can read localStorage (audit F13).
 */
const shownUser = (user: User | null): User | null =>
  user
    ? ({
        user_id: user.user_id,
        username: user.username,
        title: user.title,
        name: user.name,
        surname: user.surname,
        role: user.role,
        account_type: user.account_type,
      } as User)
    : null;

/**
 * Set while the page opens as nobody over someone else's remembered sign-in:
 * opening writes nothing back (an older record would otherwise be rewritten
 * as nobody's), so what the browser remembers stays theirs.
 */
let opening = false;
const shared = jsonStorage;
const authStorage = shared && {
  ...shared,
  setItem: (...args: Parameters<NonNullable<typeof jsonStorage>["setItem"]>) =>
    opening ? undefined : shared.setItem(...args),
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      userId: null,
      user: null,
      checking: false,
      checkFailed: false,
      checkAgain: () => check(),
      signInInstead: () => forgetHere(),

      setUser: (user) => {
        // Session first: changing who's signed in empties the caches.
        set({
          userId: user.user_id as string,
          user,
          checking: false,
          checkFailed: false,
        });
        useProjectStore.getState().addUser(user);
        useProjectStore.getState().updateUser(user.user_id as string, user);
      },

      signIn: async (username, password) => {
        try {
          get().setUser(await authApi.signIn(username, password));
          return { ok: true };
        } catch (err) {
          return failure(err);
        }
      },

      register: async (form) => {
        try {
          get().setUser(await authApi.register(form));
          return { ok: true };
        } catch (err) {
          return failure(err);
        }
      },

      restore: async () => {
        if (!get().userId) return;
        const session = currentSession();
        try {
          const me = await authApi.me();
          // Signed out, or someone else signed in, while it was asked: the
          // answer is the old session's, and doesn't sign it back in (F-2).
          if (!isCurrentSession(session)) return;
          get().setUser(me);
        } catch (err) {
          // No session to restore: the HTTP client has already signed out.
          if (!(err instanceof ApiError) || err.status !== 401) throw err;
        }
      },

      logout: () => {
        // Revokes the refresh token; signing out here doesn't wait for it.
        void authApi.signOut().catch(() => {});
        set({ userId: null, user: null, checking: false });
      },
    }),
    {
      name: storageKey("auth"),
      storage: authStorage,
      version: 4,
      // Before v3 accounts lived in the browser: nobody stays signed in
      // across the move to the server. v3 kept the whole profile.
      migrate: (persisted, version) => {
        const old = persisted as Partial<AuthState> | undefined;
        return version === 3 && old?.userId
          ? { userId: old.userId, user: shownUser(old.user ?? null) }
          : { userId: null, user: null };
      },
      partialize: (state) => ({
        userId: state.userId,
        user: shownUser(state.user),
      }),
      // The browser remembers one sign-in for all its tabs. A tab opens as
      // that person only if it's theirs, or new: not as someone else, even
      // until the session is checked, nor where whose tab it is can't be told.
      merge: (persisted, current) => {
        const kept = persisted as Partial<AuthState> | undefined;
        const tab = tabUserId();
        // A new tab's remembered person waits on the server (`checking`).
        if (tab === null)
          return { ...current, ...kept, checking: !!kept?.userId };
        if (tab !== undefined && tab === kept?.userId)
          return { ...current, ...kept };
        opening = true;
        return current;
      },
      onRehydrateStorage: () => () => {
        opening = false;
      },
    },
  ),
);

/**
 * Whose sign-in the browser remembers right now. Read from storage, not from
 * this page's state: another tab may have signed someone else in since.
 */
const rememberedUserId = (): unknown => {
  try {
    const kept = localStorage.getItem(storageKey("auth"));
    return kept && JSON.parse(kept)?.state?.userId;
  } catch {
    return undefined;
  }
};

const signOut = () =>
  useAuthStore.setState({
    userId: null,
    user: null,
    checking: false,
    checkFailed: false,
  });

/**
 * Changes this page's state without writing to what the browser remembers,
 * which other tabs share and may have changed since.
 */
const quietly = (change: () => void) => {
  const storage = useAuthStore.persist?.getOptions().storage;
  if (!storage) return change();
  useAuthStore.persist.setOptions({
    storage: { ...storage, setItem: () => {} },
  });
  try {
    change();
  } finally {
    useAuthStore.persist.setOptions({ storage });
  }
};
/** Signs this page out without writing to what the browser remembers. */
const forgetHere = () => quietly(signOut);

/** A failed refresh: the person has to sign in again. */
const signedOut = () => {
  const person = useAuthStore.getState().userId;
  // Missing where the browser allows no storage: nothing to look after.
  const storage = useAuthStore.persist?.getOptions().storage;
  if (!storage || rememberedUserId() === person) return signOut();
  // What the browser remembers is shared by its tabs, and by now it's
  // someone else's, or can't be told: this page signs out without writing
  // to it, so there's no moment when theirs is gone.
  forgetHere();
};

// A refreshed session may carry an updated user.
configureHttp({
  onSession: (session: Session) =>
    useAuthStore.getState().setUser(session.user as unknown as User),
  onSignedOut: signedOut,
  onOtherAccount: (session: Session) => {
    useAuthStore.setState({ userId: null, user: null });
    // Signed out here only: what the browser remembers is shared, and must
    // not have the tab they are signed in on ask them again when it reloads.
    const user = session.user as unknown as User;
    const { name, storage, version } = useAuthStore.persist.getOptions();
    void storage?.setItem(name!, {
      state: { userId: user.user_id as string, user: shownUser(user) },
      version,
    });
  },
});

// Records written anywhere in the app are attributed to whoever is signed in.
setSessionUserId(useAuthStore.getState().userId);
useAuthStore.subscribe((state) => setSessionUserId(state.userId));

// A tab opened anew asks the server who it is before showing anyone: a
// session gets them shown (`onSession`); none, and they sign in again; no
// answer in time, and the tab says so (`checkFailed`), showing nobody still.
function check() {
  quietly(() => useAuthStore.setState({ checkFailed: false }));
  refreshSession().then(
    (session) => {
      if (session || !useAuthStore.getState().checking) return;
      signedOut();
    },
    () => {
      if (useAuthStore.getState().checking)
        quietly(() => useAuthStore.setState({ checkFailed: true }));
    },
  );
}
if (useAuthStore.getState().checking) check();

/** The signed-in user, or undefined when nobody is. */
export const useCurrentUser = (): User | undefined => {
  const checking = useAuthStore((s) => s.checking);
  const user = useAuthStore((s) => s.user);
  const cached = useProjectStore((s) =>
    user ? s.users.find((u) => u.user_id === user.user_id) : undefined,
  );
  // Until the server says who this tab is, nobody's shown.
  if (checking) return undefined;
  return cached ?? user ?? undefined;
};

export const ROLE_LABELS: Record<User["role"], string> = {
  researcher: "Researcher",
  committee: "Committee",
  chief: "Chief",
  admin: "Admin",
};

export const ROLE_DESCRIPTIONS: Record<User["role"], string> = {
  researcher: "Drafts DMPs from proposals and submits them for approval.",
  committee: "Reviews submitted DMPs and approves or sends them back.",
  chief: "Oversees the committee's decisions.",
  admin: "Manages users and settings.",
};

export const ACCOUNT_TYPE_LABELS: Record<
  NonNullable<User["account_type"]>,
  string
> = {
  institutional: "Institutional researcher",
  citizen: "Citizen researcher",
};
