import React from "react";
import { translate as tr, type MessageKey } from "@/i18n";
import { ChevronDown, Trash2 } from "lucide-react";
import { FormField } from "@/components/ui/form-field";
import { InlineSuggestion } from "@/components/dmp/InlineSuggestion";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-provider";
import { StatusBadge } from "@/components/ui/status-badge";
import { KeywordInput } from "@/components/dmp/KeywordInput";
import { SchemaFieldTable } from "@/components/dmp/SchemaFieldTable";
import { DistributionList } from "@/components/dmp/DistributionList";
import { DomainFields } from "@/components/dmp/DomainFields";
import { datasetFieldPolicy } from "@/config/field-policy";
import {
  PROTECTION_LEVELS,
  SECURITY_CLASSIFICATION_LEVELS,
  type ProtectionLevel,
} from "@/schemas/madmp/vocabularies";
import {
  DomainKeyEnum,
  domainProfiles,
  foreignDomainKeys,
  getDomainProfile,
  type DomainKey,
} from "@/schemas/dataset/domain-profiles";
import {
  DatasetType,
  DatasetStatus,
  DataAccess,
  YesNoUnknown,
} from "@/schemas/shared";
import { isRegenerating, regenerateFlag, useDmpStore } from "@/store/dmpStore";
import type { RegenerateDirection } from "@/api/aiApi";
import type { Dataset } from "@/types/dataset";
import { cn } from "@/utils/cn";
import { useRoutePlanId } from "@/routes/planRoutes";

/** True for a stored value that isn't on the v3.0 list — kept, but flagged. */
const legacy = (value: string, options: readonly string[]) =>
  Boolean(value) && !options.includes(value);

/**
 * maDMP v3.0 lets an institution use its own scale, provided the scale is
 * named and the level given — "Mahidol data classification", "Level 2".
 */
const OtherScheme: React.FC<{
  id: string;
  nomenclature?: string;
  level?: string;
  onChange: (nomenclature: string, level: string) => void;
}> = ({ id, nomenclature = "", level = "", onChange }) => (
  // Stacked: each sits in a half-width column, where side by side truncates.
  <div className="grid grid-cols-1 gap-2">
    <Input
      id={`${id}-scheme`}
      aria-label={tr("outputs.schemeName")}
      placeholder={tr("outputs.schemePlaceholder")}
      value={nomenclature}
      onChange={(e) => onChange(e.target.value, level)}
    />
    <Input
      id={`${id}-level`}
      aria-label={tr("outputs.schemeLevel")}
      placeholder={tr("outputs.schemeLevelPlaceholder")}
      value={level}
      onChange={(e) => onChange(nomenclature, e.target.value)}
    />
  </div>
);

/** What each level means. Its name is the standard's, the same in Thai. */
const PROTECTION_LEVEL_HINTS: Record<ProtectionLevel, MessageKey> = {
  unknown: "outputs.protection.unknown",
  "not protected": "outputs.protection.notProtected",
  "Protected A": "outputs.protection.a",
  "Protected B": "outputs.protection.b",
  "Protected C": "outputs.protection.c",
  other: "outputs.protection.other",
};
/** Nothing for a level that isn't one of these, as from an earlier scale. */
const protectionHint = (level: string | undefined) => {
  const known = PROTECTION_LEVELS.find((l) => l === level);
  return known && tr(PROTECTION_LEVEL_HINTS[known]);
};

interface DatasetCardProps {
  dataset: Dataset;
}

export const DatasetCard: React.FC<DatasetCardProps> = ({ dataset }) => {
  const [expanded, setExpanded] = React.useState(true);
  const {
    updateDataset,
    changeDatasetType,
    changeDatasetDomain,
    removeDataset,
    regenerateField,
    regenerating,
  } = useDmpStore();
  const dmpId = useRoutePlanId();
  const confirm = useConfirm();

  const id = dataset.dataset_id as string;
  const planInForce = useDmpStore(
    (s) =>
      s.dmps.find((d) => d.dmp_id === s.openDmpId)?.active_version !==
      undefined,
  );
  const patch = (p: Partial<Dataset>) => updateDataset(dmpId, id, p);
  // The output's free text; FormField shows the control only where the
  // policy allows a rewrite, and for the researcher's own text, only once
  // there's something to polish.
  const rewrite = (
    field:
      "title" | "description" | "personal_data_plan" | "preservation.statement",
    label: string,
  ) => {
    const value =
      field === "preservation.statement"
        ? dataset.preservation?.statement
        : dataset[field];
    return {
      onRegenerate: (direction: RegenerateDirection) =>
        regenerateField(dmpId, { datasetId: id, field }, label, direction),
      isRegenerating:
        isRegenerating(regenerating, dmpId, regenerateFlag({ datasetId: id, field })),
      hasText: Boolean(value?.trim()),
      suggestion: (
        <InlineSuggestion
          match={{ datasetId: id, field }}
          currentValue={value}
        />
      ),
    };
  };

  const profile = getDomainProfile(dataset.domain);

  // Switching domain throws metadata away, so say which fields before doing it.
  const switchDomain = async (next: DomainKey) => {
    if (next === (dataset.domain ?? "generic")) return;
    const dropped = foreignDomainKeys(next, dataset.domain_metadata ?? {});

    if (dropped.length > 0) {
      const names = dropped.map(
        (key) => profile.fields.find((f) => f.key === key)?.label ?? key,
      );
      const ok = await confirm({
        title: tr(
          names.length === 1
            ? "outputs.switchDomain.title.one"
            : "outputs.switchDomain.title",
          { count: names.length, domain: profile.label },
        ),
        description: tr(
          names.length === 1
            ? "outputs.switchDomain.body.one"
            : "outputs.switchDomain.body",
          { next: domainProfiles[next].label, names: names.join(", ") },
        ),
        confirmLabel: tr("outputs.switchDomain.confirm"),
      });
      if (!ok) return;
    }
    changeDatasetDomain(dmpId, id, next);
  };

  const composeStatement = () => {
    const { repository, duration, format } = dataset.preservation ?? {};
    const parts = [
      repository && `Preserved in ${repository}`,
      format && `as ${format}`,
      duration && `for ${duration}`,
      dataset.preservation?.doi_requested && "with a DOI requested",
    ].filter(Boolean);
    const statement = parts.length
      ? `${parts.join(" ")}.`
      : tr("outputs.composeEmpty");
    patch({ preservation: { ...dataset.preservation, statement } });
  };

  return (
    <div className="rounded-lg border bg-card">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center gap-2">
          <span className="font-medium">
            {dataset.title || tr("outputs.untitled")}
          </span>
          <StatusBadge status="draft">
            {tr(`enum.datasetType.${dataset.type}`)}
          </StatusBadge>
          <span className="text-xs text-muted-foreground capitalize">
            {tr(`enum.datasetStatus.${dataset.status}`)}
          </span>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 transition-transform",
            expanded && "rotate-180",
          )}
        />
      </button>

      {expanded && (
        <div className="space-y-5 border-t p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label
                htmlFor={`type-${id}`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                {tr("outputs.type")}
              </label>
              <Select
                id={`type-${id}`}
                className="w-40"
                value={dataset.type}
                onChange={(e) =>
                  changeDatasetType(dmpId, id, e.target.value as Dataset["type"])
                }
              >
                {DatasetType.options.map((option) => (
                  <option key={option} value={option}>
                    {tr(`enum.datasetType.${option}`)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label
                htmlFor={`status-${id}`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                {tr("field.status")}
              </label>
              <Select
                id={`status-${id}`}
                className="w-36"
                value={dataset.status}
                onChange={(e) =>
                  patch({ status: e.target.value as Dataset["status"] })
                }
              >
                {DatasetStatus.options.map((option) => (
                  <option key={option} value={option}>
                    {tr(`enum.datasetStatus.${option}`)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label
                htmlFor={`domain-${id}`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                {tr("outputs.domain")}
              </label>
              <Select
                id={`domain-${id}`}
                className="w-44"
                value={dataset.domain ?? "generic"}
                onChange={(e) => void switchDomain(e.target.value as DomainKey)}
              >
                {DomainKeyEnum.options.map((option) => (
                  <option key={option} value={option}>
                    {domainProfiles[option].label}
                  </option>
                ))}
              </Select>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="ml-auto text-destructive hover:bg-destructive/10"
              onClick={async () => {
                if (
                  await confirm({
                    title: tr("outputs.remove.title"),
                    description: planInForce
                      ? tr("outputs.remove.major")
                      : tr("outputs.remove.body"),
                    confirmLabel: tr("outputs.remove.confirm"),
                  })
                ) {
                  // In a plan in force the removal is only proposed: the
                  // server cancels its tasks when the version that drops it
                  // takes effect. A plan not in force has no tasks yet.
                  removeDataset(dmpId, id);
                }
              }}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              {tr("common.remove")}
            </Button>
          </div>

          <FormField
            name={`title-${id}`}
            label={tr("field.title")}
            policy={datasetFieldPolicy.title}
            required
            {...rewrite("title", tr("outputs.outputTitle"))}
          >
            <Input
              id={`title-${id}`}
              value={dataset.title}
              onChange={(e) => patch({ title: e.target.value })}
            />
          </FormField>

          <FormField
            name={`description-${id}`}
            label={tr("field.description")}
            policy={datasetFieldPolicy.description}
            {...rewrite("description", tr("outputs.outputDescription"))}
          >
            <Textarea
              id={`description-${id}`}
              rows={2}
              value={dataset.description ?? ""}
              onChange={(e) => patch({ description: e.target.value })}
            />
          </FormField>

          <FormField
            name={`keyword-${id}`}
            label={tr("field.keyword")}
            policy={datasetFieldPolicy.keyword}
          >
            <KeywordInput
              id={`keyword-${id}`}
              keywords={dataset.keyword}
              onChange={(keyword) => patch({ keyword })}
            />
          </FormField>

          <section
            aria-label={tr("outputs.domainDetails")}
            className="space-y-3 rounded-lg border border-dashed p-3"
          >
            <div>
              <h4 className="text-sm font-medium">{tr("outputs.detailsOf", { domain: profile.label })}</h4>
              <p className="text-xs text-muted-foreground">
                {profile.key === "generic"
                  ? tr("outputs.coreFields")
                  : profile.description}
              </p>
            </div>
            <DomainFields
              datasetId={id}
              domain={dataset.domain}
              metadata={dataset.domain_metadata ?? {}}
              onChange={(domain_metadata) => patch({ domain_metadata })}
            />
          </section>

          <div>
            <label
              htmlFor={`located-${id}`}
              className="mb-1 block text-sm font-medium"
            >
              {tr("outputs.locatedAt")}
            </label>
            <Input
              id={`located-${id}`}
              value={dataset.located_at ?? ""}
              onChange={(e) => patch({ located_at: e.target.value })}
              placeholder={tr("outputs.locatedAtPlaceholder")}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField
              name={`access-${id}`}
              label={tr("field.access")}
              policy={datasetFieldPolicy.access}
              required
            >
              <Select
                id={`access-${id}`}
                value={dataset.access}
                onChange={(e) =>
                  patch({ access: e.target.value as Dataset["access"] })
                }
              >
                {DataAccess.options.map((option) => (
                  <option key={option} value={option}>
                    {tr(`enum.access.${option}`)}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              name={`personal-${id}`}
              label={tr("outputs.personalData")}
              policy={datasetFieldPolicy.personal_data}
              required
            >
              <Select
                id={`personal-${id}`}
                value={dataset.personal_data}
                onChange={(e) =>
                  patch({
                    personal_data: e.target.value as Dataset["personal_data"],
                  })
                }
              >
                {YesNoUnknown.options.map((option) => (
                  <option key={option} value={option}>
                    {tr(`enum.yesNoUnknown.${option}`)}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              name={`sensitive-${id}`}
              label={tr("outputs.sensitiveData")}
              policy={datasetFieldPolicy.sensitive_data}
              required
            >
              <Select
                id={`sensitive-${id}`}
                value={dataset.sensitive_data}
                onChange={(e) =>
                  patch({
                    sensitive_data: e.target.value as Dataset["sensitive_data"],
                  })
                }
              >
                {YesNoUnknown.options.map((option) => (
                  <option key={option} value={option}>
                    {tr(`enum.yesNoUnknown.${option}`)}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <FormField
            name={`personal-plan-${id}`}
            label={tr("outputs.personalDataPlan")}
            policy={datasetFieldPolicy.personal_data_plan}
            {...rewrite("personal_data_plan", tr("outputs.personalDataPlan"))}
          >
            <Textarea
              id={`personal-plan-${id}`}
              rows={2}
              value={dataset.personal_data_plan ?? ""}
              onChange={(e) => patch({ personal_data_plan: e.target.value })}
              placeholder={tr("ethical.leaveBlank")}
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              name={`protection-${id}`}
              label={tr("field.protection_level")}
              policy={datasetFieldPolicy.protection_level}
              required
              hint={protectionHint(dataset.protection_level)}
            >
              <div className="space-y-2">
                <Select
                  id={`protection-${id}`}
                  value={dataset.protection_level}
                  onChange={(e) => patch({ protection_level: e.target.value })}
                >
                  <option value="" disabled>
                    {tr("general.select")}
                  </option>
                  {PROTECTION_LEVELS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                  {/* A value from before maDMP v3.0 stays visible until changed. */}
                  {legacy(dataset.protection_level, PROTECTION_LEVELS) && (
                    <option value={dataset.protection_level}>
                      {tr("outputs.earlierScale", { value: dataset.protection_level })}
                    </option>
                  )}
                </Select>
                {dataset.protection_level === "other" && (
                  <OtherScheme
                    id={`protection-${id}`}
                    nomenclature={dataset.protection_level_other_nomenclature}
                    level={dataset.protection_level_other}
                    onChange={(nomenclature, level) =>
                      patch({
                        protection_level_other_nomenclature: nomenclature,
                        protection_level_other: level,
                      })
                    }
                  />
                )}
              </div>
            </FormField>

            <FormField
              name={`security-${id}`}
              label={tr("outputs.security")}
              policy={datasetFieldPolicy.security_classification_level}
              required
            >
              <div className="space-y-2">
                <Select
                  id={`security-${id}`}
                  value={dataset.security_classification_level}
                  onChange={(e) =>
                    patch({ security_classification_level: e.target.value })
                  }
                >
                  <option value="" disabled>
                    {tr("general.select")}
                  </option>
                  {SECURITY_CLASSIFICATION_LEVELS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                  {legacy(
                    dataset.security_classification_level,
                    SECURITY_CLASSIFICATION_LEVELS,
                  ) && (
                    <option value={dataset.security_classification_level}>
                      {tr("outputs.earlierScale", {
                        value: dataset.security_classification_level,
                      })}
                    </option>
                  )}
                </Select>
                {dataset.security_classification_level === "other" && (
                  <OtherScheme
                    id={`security-${id}`}
                    nomenclature={
                      dataset.security_classification_level_other_nomenclature
                    }
                    level={dataset.security_classification_level_other}
                    onChange={(nomenclature, level) =>
                      patch({
                        security_classification_level_other_nomenclature:
                          nomenclature,
                        security_classification_level_other: level,
                      })
                    }
                  />
                )}
              </div>
            </FormField>
          </div>

          <div>
            <label
              htmlFor={`dqa-${id}`}
              className="mb-1 block text-sm font-medium"
            >
              {tr("outputs.qa")}
            </label>
            <Textarea
              id={`dqa-${id}`}
              rows={2}
              value={dataset.data_quality_assurance ?? ""}
              onChange={(e) =>
                patch({ data_quality_assurance: e.target.value })
              }
              placeholder={tr("ethical.leaveBlank")}
            />
          </div>

          {dataset.type === "raw" && (
            <div>
              <h3 className="mb-2 text-sm font-medium">{tr("summary.schemaFields")}</h3>
              <SchemaFieldTable
                fields={dataset.schema_fields}
                onChange={(schema_fields) => patch({ schema_fields })}
              />
            </div>
          )}

          {dataset.type === "software" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`repo-url-${id}`}
                  className="mb-1 block text-sm font-medium"
                >
                  {tr("outputs.repositoryUrl")}
                </label>
                <Input
                  id={`repo-url-${id}`}
                  value={dataset.repository_url ?? ""}
                  onChange={(e) => patch({ repository_url: e.target.value })}
                  placeholder="https://…"
                />
              </div>
              <div>
                <label
                  htmlFor={`sw-version-${id}`}
                  className="mb-1 block text-sm font-medium"
                >
                  {tr("outputs.softwareVersion")}
                </label>
                <Input
                  id={`sw-version-${id}`}
                  value={dataset.software_version ?? ""}
                  onChange={(e) => patch({ software_version: e.target.value })}
                />
              </div>
            </div>
          )}

          <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
            <h3 className="text-sm font-medium">{tr("field.preservation")}</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Input
                aria-label={tr("outputs.repository")}
                placeholder={tr("outputs.repository")}
                value={dataset.preservation?.repository ?? ""}
                onChange={(e) =>
                  patch({
                    preservation: {
                      ...dataset.preservation,
                      repository: e.target.value,
                    },
                  })
                }
              />
              <Input
                aria-label={tr("outputs.duration")}
                placeholder={tr("outputs.durationPlaceholder")}
                value={dataset.preservation?.duration ?? ""}
                onChange={(e) =>
                  patch({
                    preservation: {
                      ...dataset.preservation,
                      duration: e.target.value,
                    },
                  })
                }
              />
              <Input
                aria-label={tr("outputs.format")}
                placeholder={tr("outputs.format")}
                value={dataset.preservation?.format ?? ""}
                onChange={(e) =>
                  patch({
                    preservation: {
                      ...dataset.preservation,
                      format: e.target.value,
                    },
                  })
                }
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Toggle
                checked={dataset.preservation?.doi_requested ?? false}
                onCheckedChange={(checked) =>
                  patch({
                    preservation: {
                      ...dataset.preservation,
                      doi_requested: checked,
                    },
                  })
                }
              />
              {tr("outputs.doi")}
            </label>

            <FormField
              name={`statement-${id}`}
              label={tr("outputs.statement")}
              policy={datasetFieldPolicy["preservation.statement"]}
              {...rewrite("preservation.statement", tr("outputs.statement"))}
            >
              <div className="space-y-2">
                <Textarea
                  id={`statement-${id}`}
                  rows={2}
                  value={dataset.preservation?.statement ?? ""}
                  onChange={(e) =>
                    patch({
                      preservation: {
                        ...dataset.preservation,
                        statement: e.target.value,
                      },
                    })
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={composeStatement}
                >
                  {tr("outputs.compose")}
                </Button>
              </div>
            </FormField>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-medium">{tr("field.distribution")}</h3>
            <DistributionList
              datasetId={id}
              distributions={dataset.distribution}
              onChange={(distribution) => patch({ distribution })}
            />
          </div>
        </div>
      )}
    </div>
  );
};
