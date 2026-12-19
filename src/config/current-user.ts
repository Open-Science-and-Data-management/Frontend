let sessionUserId: string | null = null;
/** Counts changes of who is signed in (audit F-2). */
let sessionEpoch = 0;
const sessionListeners = new Set<() => void>();

/** Who is signed in right now, or null. */
export const getSessionUserId = () => sessionUserId;

/** Set by the auth store on sign-in, sign-out and reload. */
export const setSessionUserId = (id: string | null) => {
  if (id === sessionUserId) return;
  sessionUserId = id;
  sessionEpoch += 1;
  sessionListeners.forEach((listener) => listener());
};

/**
 * Which session this is. It changes whenever the person signed in does,
 * even back to the same one. Taken before a request; its answer goes into a
 * store only if `isCurrentSession` still holds, so nothing asked for one
 * person lands after another has signed in on the tab (audit F-2).
 */
export const currentSession = () => sessionEpoch;
export const isCurrentSession = (session: number) => session === sessionEpoch;

/**
 * Runs when the person signed in changes. For in-memory caches of one
 * person's data, which must not outlive their session in a shared tab.
 */
export const onSessionChange = (listener: () => void) => {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
};

