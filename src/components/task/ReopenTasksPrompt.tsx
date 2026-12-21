import React from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDmpStore } from "@/store/dmpStore";
import { useTaskStore } from "@/store/taskStore";
import { useToastStore } from "@/store/toastStore";
import { useT } from "@/i18n";

/**
 * Tasks cancelled when their output was removed, now that the output is back.
 * Their cancellation went through sign-off, so nothing is reopened for you:
 * each one is chosen, goes back to the status it had, and is linked to the
 * output as it returned.
 */
export const ReopenTasksPrompt: React.FC = () => {
  const say = useT();
  const openDmpId = useDmpStore((s) => s.openDmpId);
  const offers = useTaskStore((s) => s.reopenOffers);
  const reopenFromOffer = useTaskStore((s) => s.reopenFromOffer);
  const dismiss = useTaskStore((s) => s.dismissReopenOffer);
  const toast = useToastStore((s) => s.toast);
  const offer = offers.find((o) => o.dmp_id === openDmpId);
  const [chosen, setChosen] = React.useState<string[]>([]);

  if (!offer) return null;

  const toggle = (id: string) =>
    setChosen((list) =>
      list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    );

  return (
    <section
      aria-label={say("reopen.label")}
      className="rounded-lg border bg-card p-5 text-left"
    >
      <h2 className="text-sm font-semibold">{say("reopen.heading")}</h2>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {say("reopen.intro")}
      </p>

      <ul className="mt-3 space-y-2">
        {offer.items.map((item) => (
          <li key={item.task_id}>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                id={`reopen-${item.task_id}`}
                type="checkbox"
                className="mt-1"
                checked={chosen.includes(item.task_id)}
                onChange={() => toggle(item.task_id)}
              />
              <span className="min-w-0">
                <span className="block font-medium">{item.title}</span>
                <span className="block text-xs text-muted-foreground">
                  {say("reopen.backTo", {
                    status: say(`task.state.${item.restore_to}`),
                  })}{" "}
                  · {item.output_title}
                  {item.relinked && ` · ${say("reopen.relinked")}`}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={chosen.length === 0}
          onClick={async () => {
            const n = await reopenFromOffer(offer.offer_id, chosen);
            setChosen([]);
            if (n === 0) return;
            toast({
              title: {
                key: n === 1 ? "reopen.done.one" : "reopen.done.other",
                vars: { count: n },
              },
              description: { key: "reopen.doneHint" },
            });
          }}
        >
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
          {chosen.length > 0
            ? say("reopen.chosen", { count: chosen.length })
            : say("reopen.chosenNone")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            dismiss(offer.offer_id);
            setChosen([]);
          }}
        >
          {say("reopen.keep")}
        </Button>
      </div>
    </section>
  );
};
