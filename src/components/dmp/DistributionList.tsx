import React from "react";
import { translate as tr } from "@/i18n";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { DataAccess } from "@/schemas/shared";
import type { Distribution } from "@/types/dataset";

interface DistributionListProps {
  /** Scopes input ids, so the readiness list can focus one directly. */
  datasetId: string;
  distributions: Distribution[];
  onChange: (distributions: Distribution[]) => void;
}

const makeId = () => Math.random().toString(36).substring(2, 10);

export const DistributionList: React.FC<DistributionListProps> = ({
  datasetId,
  distributions,
  onChange,
}) => {
  const update = (index: number, patch: Partial<Distribution>) =>
    onChange(
      distributions.map((d, i) => (i === index ? { ...d, ...patch } : d)),
    );

  const remove = (index: number) =>
    onChange(distributions.filter((_, i) => i !== index));

  const add = () =>
    onChange([
      ...distributions,
      { distribution_id: makeId(), title: "", data_access: "shared" },
    ]);

  return (
    <div className="space-y-3">
      {distributions.map((dist, i) => (
        <div
          key={dist.distribution_id ?? i}
          className="grid grid-cols-1 gap-2 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2"
        >
          <Input
            id={`distribution-title-${datasetId}-${i}`}
            aria-label={tr("dist.title")}
            placeholder={tr("field.title")}
            value={dist.title}
            onChange={(e) => update(i, { title: e.target.value })}
          />
          <Select
            id={`distribution-data_access-${datasetId}-${i}`}
            aria-label={tr("field.access")}
            value={dist.data_access}
            onChange={(e) =>
              update(i, {
                data_access: e.target
                  .value as (typeof DataAccess.options)[number],
              })
            }
          >
            {DataAccess.options.map((option) => (
              <option key={option} value={option}>
                {tr(`enum.access.${option}`)}
              </option>
            ))}
          </Select>
          <Input
            id={`distribution-access_url-${datasetId}-${i}`}
            aria-label={tr("dist.accessUrl")}
            placeholder={tr("dist.accessUrl")}
            value={dist.access_url ?? ""}
            onChange={(e) => update(i, { access_url: e.target.value })}
          />
          <Input
            id={`distribution-download_url-${datasetId}-${i}`}
            aria-label={tr("dist.downloadUrl")}
            placeholder={tr("dist.downloadUrl")}
            value={dist.download_url ?? ""}
            onChange={(e) => update(i, { download_url: e.target.value })}
          />
          <Input
            id={`distribution-format-${datasetId}-${i}`}
            aria-label={tr("outputs.format")}
            placeholder={tr("dist.formatPlaceholder")}
            value={dist.format ?? ""}
            onChange={(e) => update(i, { format: e.target.value })}
          />
          <div>
            <Input
              id={`distribution-license-${datasetId}-${i}`}
              aria-label={tr("field.license")}
              placeholder={tr("dist.licensePlaceholder")}
              value={dist.license ?? ""}
              invalid={dist.data_access === "open" && !dist.license?.trim()}
              onChange={(e) => update(i, { license: e.target.value })}
            />
            {/* maDMP v3.0 requires a licence on open data. */}
            {dist.data_access === "open" && !dist.license?.trim() && (
              <p className="mt-1 text-xs text-destructive" role="alert">
                {tr("dist.openNeedsLicence")}
              </p>
            )}
          </div>
          <div className="flex justify-end sm:col-span-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10"
              onClick={() => remove(i)}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              {tr("dist.remove")}
            </Button>
          </div>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={add}>
        <Plus className="mr-1.5 h-3.5 w-3.5" />
        {tr("dist.add")}
      </Button>
    </div>
  );
};
