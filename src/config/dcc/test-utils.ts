import type { DmpDraft } from "@/types/dmp";
import type { DccItem, DccOption } from "./types";

const baseDraft = (): DmpDraft =>
  ({
    dataset: [{ title: "d", distribution: [{ title: "f" }] }],
  }) as unknown as DmpDraft;

/** A draft that looks as if `option` had just been applied to a plan with one dataset. */
export const draftAfter = (option: DccOption): DmpDraft => {
  const draft = baseDraft() as unknown as Record<string, unknown> & {
    dataset: { distribution: Record<string, unknown>[] }[] & Record<string, unknown>[];
  };
  for (const write of option.writes ?? []) {
    if (write.target === "plan") {
      draft[write.field] = write.value;
      continue;
    }
    for (const dataset of draft.dataset) {
      if (write.field === "distribution.license") {
        for (const dist of dataset.distribution) dist.license = write.value;
      } else {
        const path = write.field.split(".");
        let node = dataset as Record<string, unknown>;
        for (const key of path.slice(0, -1)) {
          node[key] = (node[key] as Record<string, unknown> | undefined) ?? {};
          node = node[key] as Record<string, unknown>;
        }
        node[path[path.length - 1]] = write.value;
      }
    }
  }
  return draft as unknown as DmpDraft;
};

/** Spec §9: on a draft produced by one option, at most one option of an item may match. */
export const itemsWithSimultaneousMatches = (items: DccItem[]): string[] => {
  const problems: string[] = [];
  for (const item of items) {
    for (const applied of item.options ?? []) {
      const draft = draftAfter(applied);
      const matching = (item.options ?? [])
        .filter((o) => o.matches?.(draft))
        .map((o) => o.id);
      if (matching.length > 1) {
        problems.push(`${item.id}: after option ${applied.id}, options ${matching.join(", ")} all match`);
      }
    }
  }
  return problems;
};
