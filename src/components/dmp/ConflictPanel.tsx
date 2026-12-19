import * as React from "react";
import { GitMerge } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import {
  aboutPlan,
  conflictMine,
  useDmpStore,
  type ConflictChoice,
  type DraftConflictItem,
} from "@/store/dmpStore";
import { useToastStore } from "@/store/toastStore";
import { conflictLabel, conflictValue, isItemPath } from "./conflictText";

/**
 * The open plan's clashes with another session's save (F8): for each part
 * both changed, the value before, this tab's and the saved one, and a pick.
 * Picking changes nothing; Apply, once every part has a pick, puts the
 * picks into the draft and saves it. Until then the plan isn't saved, so
 * neither side's value is written over.
 */
export const ConflictPanel: React.FC = () => {
  const tr = useT();
  const conflict = useDmpStore((s) => s.conflict);
  const draft = useDmpStore((s) => s.draft);
  const toast = useToastStore((s) => s.toast);
  // Notices and the apply in progress belong to the plan they're about:
  // the panel can stay mounted while the editor moves to another plan,
  // whose clashes are its own (F5 layer 2).
  const [notice, setNotice] = React.useState<{ dmpId: string; text: string } | null>(null);
  const [busyFor, setBusyFor] = React.useState<string | null>(null);

  // A newer saved copy of the same plan came in while open: picks it
  // changed were cleared. Another plan's clash says nothing about this one.
  const seen = React.useRef<{ dmpId: string; revision: number } | null>(null);
  const shownId = conflict?.dmpId ?? null;
  const shownRevision = conflict?.revision ?? null;
  React.useEffect(() => {
    const now =
      shownId !== null && shownRevision !== null
        ? { dmpId: shownId, revision: shownRevision }
        : null;
    const before = seen.current;
    if (before && now && before.dmpId === now.dmpId && before.revision !== now.revision)
      setNotice({ dmpId: now.dmpId, text: tr("conflict.stale") });
    seen.current = now;
  }, [shownId, shownRevision, tr]);

  if (!conflict) return null;
  const busy = busyFor === conflict.dmpId;
  const shownNotice = notice?.dmpId === conflict.dmpId ? notice.text : null;
  const left = conflict.items.filter((item) => !item.choice).length;

  const choose = (item: DraftConflictItem, choice: ConflictChoice) =>
    useDmpStore.getState().chooseConflict(conflict.dmpId, item.key, choice);
  const chooseAll = (choice: ConflictChoice) =>
    useDmpStore.getState().chooseAllConflicts(conflict.dmpId, choice);

  const apply = async () => {
    const dmpId = conflict.dmpId;
    setBusyFor(dmpId);
    setNotice(null);
    const result = await useDmpStore
      .getState()
      .applyConflicts(dmpId, conflict.revision);
    setBusyFor((id) => (id === dmpId ? null : id));
    const say = (text: string) => setNotice({ dmpId, text });
    if (result === "applied")
      toast({ title: aboutPlan(tr("conflict.applied"), dmpId) });
    else if (result === "stale") say(tr("conflict.stale"));
    else if (result === "conflict") say(tr("conflict.again"));
    else if (result === "failed") say(tr("conflict.failed"));
  };

  return (
    <section
      aria-labelledby="conflict-title"
      className="space-y-4 rounded-lg border border-warn/50 bg-warn-subtle/40 p-4"
    >
      <div className="flex items-start gap-3">
        <GitMerge className="mt-0.5 h-5 w-5 shrink-0 text-warn" aria-hidden />
        <div className="space-y-1">
          <h2 id="conflict-title" className="font-medium">
            {tr("conflict.title")}
          </h2>
          <p className="text-sm text-muted-foreground">{tr("conflict.body")}</p>
        </div>
      </div>

      {shownNotice && (
        <p role="status" className="text-sm font-medium text-warn">
          {shownNotice}
        </p>
      )}

      <ul className="space-y-3">
        {conflict.items.map((item) => {
          const label = conflictLabel(item.path, [draft, item.theirs, item.base]);
          const atItem = isItemPath(item.path);
          const mine = conflictMine(item, draft);
          return (
            <li
              key={item.key}
              data-conflict={item.key}
              className="space-y-2 rounded-md border bg-card p-3"
            >
              <p className="text-sm font-medium">{label}</p>
              <dl className="grid gap-2 text-sm sm:grid-cols-3">
                <Value label={tr("conflict.base")} value={conflictValue(item.base, atItem)} />
                <Value
                  label={tr("conflict.mine")}
                  value={conflictValue(mine, atItem)}
                  chosen={item.choice === "mine"}
                />
                <Value
                  label={tr("conflict.theirs")}
                  value={conflictValue(item.theirs, atItem)}
                  chosen={item.choice === "theirs"}
                />
              </dl>
              <div role="group" aria-label={label} className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={item.choice === "mine" ? "default" : "outline"}
                  aria-pressed={item.choice === "mine"}
                  onClick={() => choose(item, "mine")}
                >
                  {tr("conflict.keepMine")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={item.choice === "theirs" ? "default" : "outline"}
                  aria-pressed={item.choice === "theirs"}
                  onClick={() => choose(item, "theirs")}
                >
                  {tr("conflict.keepTheirs")}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="ghost" onClick={() => chooseAll("mine")}>
            {tr("conflict.allMine")}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => chooseAll("theirs")}>
            {tr("conflict.allTheirs")}
          </Button>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {left > 0 ? tr("conflict.left", { count: left }) : tr("conflict.ready")}
          </span>
          <Button type="button" disabled={left > 0 || busy} onClick={() => void apply()}>
            {tr("conflict.apply")}
          </Button>
        </div>
      </div>
    </section>
  );
};

const Value: React.FC<{ label: string; value: string; chosen?: boolean }> = ({
  label,
  value,
  chosen,
}) => (
  <div
    className={`rounded border p-2 ${chosen ? "border-primary bg-primary/5" : "border-transparent bg-muted/40"}`}
  >
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words">{value}</dd>
  </div>
);
