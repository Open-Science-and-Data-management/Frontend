import { useCallback } from "react";
import { NOT_SET, type FieldChange } from "@/config/plan-diff";
import { changeLabel, changeSides } from "@/config/changeWords";
import { useT } from "@/i18n";
import { userFullName } from "@/schemas/user";
import { useProjectStore } from "@/store/projectStore";

/**
 * A change's "from → to" as a person should read it. Diffs hold raw values,
 * and a linked account is an id there; here it becomes the account's name.
 * A value that isn't set reads in the chosen language.
 */
export const useChangeText = () => {
  const users = useProjectStore((s) => s.users);
  const say = useT();
  return useCallback(
    (change: FieldChange) => {
      if (change.target?.field !== "user_id")
        return changeSides(change, say).join(" → ");
      const name = (id: string) => {
        if (id === NOT_SET) return say("changeWords.noAccount");
        const user = users.find((u) => u.user_id === id);
        return user ? userFullName(user) : say("changeWords.unknownAccount");
      };
      return `${name(change.from)} → ${name(change.to)}`;
    },
    [users, say],
  );
};

/** What a change touches, in the chosen language (its stored label, worded again). */
export const useChangeLabel = () => {
  const say = useT();
  return useCallback((change: FieldChange) => changeLabel(change, say), [say]);
};

/** A change's two sides, "from" then "to", with "not set" in the chosen language. */
export const useChangeSides = () => {
  const say = useT();
  return useCallback((change: FieldChange) => changeSides(change, say), [say]);
};
