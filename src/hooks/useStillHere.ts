import React from "react";
import { UNSAFE_NavigationContext, useLocation } from "react-router-dom";

/**
 * For work that finishes after the person may have moved on. `markHere()`
 * notes where they are as it starts; the check it returns says whether
 * they're still at that address: same path, whatever the screen shows now.
 * A plan's own route may swap its screen (an archived plan shows a notice
 * in place of the editor) without the person going anywhere; going to
 * another plan, the library or any other screen changes the path.
 *
 * Read from the router's history, which outlives this screen, so it holds
 * after the screen unmounts; where that isn't available, from the last
 * path this screen saw.
 *
 * Known limits (accepted in Phase 6 review):
 * - `UNSAFE_NavigationContext` is not a public API: check it again on any
 *   React Router upgrade.
 * - Only the path is compared: a change of query string alone (`?step=`)
 *   counts as still here.
 * - A → B → A before the work finishes counts as still here, as the path
 *   is the same again. Comparing `location.key` or a navigation generation
 *   would be stricter; add tests for A → B → A before changing to that.
 */
export const useStillHere = () => {
  const { navigator } = React.useContext(UNSAFE_NavigationContext);
  const { pathname } = useLocation();
  const seen = React.useRef(pathname);
  seen.current = pathname;
  return React.useCallback(() => {
    const now = () =>
      (navigator as { location?: { pathname: string } }).location?.pathname ??
      seen.current;
    const startedAt = now();
    return () => now() === startedAt;
  }, [navigator]);
};
