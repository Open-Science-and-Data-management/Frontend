import React from "react";
import { translate as tr } from "@/i18n";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { DatasetCard } from "@/components/dmp/DatasetCard";
import { DatasetType } from "@/schemas/shared";
import { useDmpStore } from "@/store/dmpStore";
import type { Dataset } from "@/types/dataset";
import { useRoutePlanId } from "@/routes/planRoutes";

export const DatasetList: React.FC = () => {
  const { draft, addDataset } = useDmpStore();
  const dmpId = useRoutePlanId();
  const datasets = draft.dataset ?? [];
  const [newType, setNewType] = React.useState<Dataset["type"]>("raw");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">{tr("outputs.heading")}</h2>
          <p className="text-xs text-muted-foreground">
            {tr("outputs.hint")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            aria-label={tr("outputs.newType")}
            className="w-32"
            value={newType}
            onChange={(e) => setNewType(e.target.value as Dataset["type"])}
          >
            {DatasetType.options.map((option) => (
              <option key={option} value={option}>
                {tr(`enum.datasetType.${option}`)}
              </option>
            ))}
          </Select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => addDataset(dmpId, newType)}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            {tr("outputs.add")}
          </Button>
        </div>
      </div>

      {datasets.length === 0 && (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          {tr("outputs.none")}
        </p>
      )}

      <div className="space-y-3">
        {datasets.map((dataset) => (
          <DatasetCard key={dataset.dataset_id} dataset={dataset} />
        ))}
      </div>
    </div>
  );
};
