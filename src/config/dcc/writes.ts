import { datasetFieldPolicy, dmpFieldPolicy } from "@/config/field-policy";
import type { DmpDraft } from "@/types/dmp";
import { sameValue } from "@/utils/sameValue";
import type { DccItem, DccWrite } from "./types";

export type DccFieldChange = {
  write: DccWrite;
  datasetId?: string;
  distributionId?: string;
  from: unknown;
  to: unknown;
};

export type WritePlan = {
  changes: DccFieldChange[];
  conflicts: DccFieldChange[];
  majorTrigger: boolean;
  skippedForNoDataset: boolean;
};

type Obj = Record<string, unknown>;
type DraftDataset = { dataset_id?: string; distribution?: Obj[] } & Obj;

const isEmpty = (v: unknown): boolean =>
  v == null || v === "" || (Array.isArray(v) && v.length === 0);

const readPath = (node: Obj, field: string): unknown => {
  let cur: unknown = node;
  for (const key of field.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Obj)[key];
  }
  return cur;
};

const writesOf = (item: DccItem, optionIds: string[]): DccWrite[] =>
  (item.options ?? [])
    .filter((o) => optionIds.includes(o.id))
    .flatMap((o) => o.writes ?? []);

/** What the previously chosen options would have left in this field, if any. */
const previousValue = (
  prev: DccWrite[],
  write: DccWrite,
): { has: boolean; value?: unknown } => {
  const hit = [...prev]
    .reverse()
    .find((w) => w.target === write.target && w.field === write.field);
  return hit ? { has: true, value: hit.value } : { has: false };
};

export const planWrites = (args: {
  item: DccItem;
  optionIds: string[];
  previousOptionIds?: string[];
  draft: DmpDraft;
  datasetIds?: string[];
}): WritePlan => {
  const { item, optionIds, previousOptionIds = [], draft, datasetIds } = args;
  const writes = writesOf(item, optionIds);
  const prevWrites = writesOf(item, previousOptionIds);
  const datasets = ((draft as unknown as { dataset?: DraftDataset[] }).dataset ?? []);

  const changes: DccFieldChange[] = [];
  const conflicts: DccFieldChange[] = [];
  let majorTrigger = false;
  const hasDatasetWrite = writes.some((w) => w.target === "dataset");

  const record = (change: DccFieldChange, current: unknown, policyKey: string, plan: boolean) => {
    if (sameValue(current, change.to)) return;
    changes.push(change);
    const policy = plan ? dmpFieldPolicy[policyKey] : datasetFieldPolicy[policyKey];
    if (policy?.isMajorTrigger) majorTrigger = true;
    const prev = previousValue(prevWrites, change.write);
    const fromPrevious = prev.has && sameValue(current, prev.value);
    if (!isEmpty(current) && !fromPrevious) conflicts.push(change);
  };

  for (const write of writes) {
    if (write.target === "plan") {
      const current = (draft as unknown as Obj)[write.field];
      record(
        { write, from: current, to: write.value },
        current,
        write.field,
        true,
      );
      continue;
    }
    datasets.forEach((dataset, index) => {
      // A dataset without an id can only be reached when no ids were given.
      const key = dataset.dataset_id ?? `#${index}`;
      if (datasetIds && (dataset.dataset_id === undefined || !datasetIds.includes(dataset.dataset_id))) {
        return;
      }
      const datasetId = dataset.dataset_id ?? key;
      if (write.field === "distribution.license") {
        (dataset.distribution ?? []).forEach((dist, di) => {
          const current = dist.license;
          record(
            {
              write,
              datasetId,
              distributionId: (dist.distribution_id as string | undefined) ?? `#${di}`,
              from: current,
              to: write.value,
            },
            current,
            write.field,
            false,
          );
        });
        return;
      }
      const current = readPath(dataset, write.field);
      record({ write, datasetId, from: current, to: write.value }, current, write.field, false);
    });
  }

  return {
    changes,
    conflicts,
    majorTrigger,
    skippedForNoDataset: hasDatasetWrite && datasets.length === 0,
  };
};
