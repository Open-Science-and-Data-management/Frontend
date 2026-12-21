import React from "react";
import { formatDate } from "@/i18n/dates";
import { translate as tr, useLocale } from "@/i18n";
import {
  MADMP_SCHEMA_NAME,
  MADMP_SCHEMA_VERSION,
} from "@/schemas/madmp/vocabularies";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { StatusBadge } from "@/components/ui/status-badge";
import { contributorFullName } from "@/schemas/contributor";
import { isWebUrl } from "@/schemas/shared/web-url";
import { useDmpStore } from "@/store/dmpStore";
import { useProjectStore } from "@/store/projectStore";
import type { DmpDraft } from "@/types/dmp";


const fmtDate = (d: Date | undefined) => (d ? formatDate(d, "date") : tr("summary.notProvided"));

const Section: React.FC<{
  title: string;
  onEdit?: () => void;
  children: React.ReactNode;
}> = ({ title, onEdit, children }) => (
  <section className="rounded-lg border bg-card p-5">
    <div className="mb-4 flex min-h-9 items-center justify-between gap-4">
      <h2 className="font-semibold">{title}</h2>
      {onEdit && (
        <Button variant="ghost" size="sm" onClick={onEdit}>
          <Pencil className="mr-1.5 h-3.5 w-3.5" />
          {tr("summary.edit")}
        </Button>
      )}
    </div>
    {children}
  </section>
);

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div className="min-w-0">
    <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
    <dd className="mt-0.5 text-sm wrap-break-words">{children || tr("summary.notProvided")}</dd>
  </div>
);

/**
 * A protection level or security classification in words. Under the
 * institution's own scheme ("other") that's the scheme and level typed, put
 * together as the export does; any other value is shown as it's stored.
 */
const levelText = (value?: string, scheme?: string, level?: string) =>
  value?.trim().toLowerCase() === "other"
    ? [scheme?.trim(), level?.trim()].filter(Boolean).join(": ") ||
      tr("enum.level.other")
    : value;

interface DmpReviewProps {
  /** Without it the plan is read-only — how a reviewer sees it. */
  onEditSection?: (section: string) => void;
  /** The plan to show; defaults to the one open in the editor. */
  draft?: DmpDraft;
}

export const DmpReview: React.FC<DmpReviewProps> = ({
  onEditSection,
  draft: shown,
}) => {
  // Words and dates here are read as it draws: drawn again when the language changes.
  useLocale();
  const open = useDmpStore((s) => s.draft);
  const draft = shown ?? open;
  const edit = (section: string) =>
    onEditSection ? () => onEditSection(section) : undefined;
  const project = useProjectStore((s) =>
    s.projects.find((p) => p.project_id === draft.project_id),
  );
  const datasets = draft.dataset ?? [];
  const contributors = draft.contributor ?? [];
  const costs = draft.cost ?? [];
  const costTotal = costs.reduce((sum, c) => sum + (c.value || 0), 0);

  return (
    <div className="space-y-4">
      <Section title={tr("section.general")} onEdit={edit("general")}>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={tr("field.title")}>{draft.title}</Field>
          <Field label={tr("field.language")}>{draft.language}</Field>
          <div className="sm:col-span-2">
            <Field label={tr("field.description")}>{draft.description}</Field>
          </div>
          <Field label={tr("field.alternate_identifier")}>
            {draft.alternate_identifier?.identifier
              ? `${draft.alternate_identifier.type}: ${draft.alternate_identifier.identifier}`
              : tr("summary.notProvided")}
          </Field>
          <Field label={tr("summary.timeline")}>
            {fmtDate(draft.begin_date)} → {fmtDate(draft.end_date)}
          </Field>
        </dl>
      </Section>

      <Section title={tr("section.ethical")} onEdit={edit("ethical")}>
        <dl className="grid grid-cols-1 gap-4">
          <Field label={tr("summary.ethicalIssues")}>
            {draft.ethical_issues_exist
              ? tr("summary.issuesApply")
              : tr("summary.noIssues")}
          </Field>
          {draft.ethical_issues_exist && (
            <>
              <Field label={tr("field.description")}>
                {draft.ethical_issues_description}
              </Field>
              <Field label={tr("summary.report")}>
                {/* Plans saved before http(s)-only validation may hold any
                    scheme: only a web link becomes clickable. */}
                {draft.ethical_issues_report &&
                isWebUrl(draft.ethical_issues_report) ? (
                  <a
                    href={draft.ethical_issues_report}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-primary underline underline-offset-2"
                  >
                    {draft.ethical_issues_report}
                  </a>
                ) : (
                  draft.ethical_issues_report || null
                )}
              </Field>
            </>
          )}
          <Field label={tr("ethical.indigenous")}>
            {draft.indigenous_considerations || tr("summary.notApplicable")}
          </Field>
        </dl>
      </Section>

      <Section
        title={tr("summary.outputs", { count: datasets.length })}
        onEdit={edit("dataset")}
      >
        <div className="space-y-4">
          {datasets.map((d) => (
            <div
              key={d.dataset_id}
              className="rounded-md border bg-muted/20 p-4"
            >
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="font-medium">
                  {d.title || tr("summary.untitledOutput")}
                </span>
                <StatusBadge status="draft">
                  {tr(`enum.datasetType.${d.type}`)}
                </StatusBadge>
                <span className="text-xs text-muted-foreground capitalize">
                  {tr(`enum.datasetStatus.${d.status}`)}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field label={tr("field.access")}>{tr(`enum.access.${d.access}`)}</Field>
                <Field label={tr("field.personal_data")}>{tr(`enum.yesNoUnknown.${d.personal_data}`)}</Field>
                <Field label={tr("field.sensitive_data")}>{tr(`enum.yesNoUnknown.${d.sensitive_data}`)}</Field>
                <Field label={tr("summary.protection")}>
                  {levelText(
                    d.protection_level,
                    d.protection_level_other_nomenclature,
                    d.protection_level_other,
                  )}
                </Field>
                <Field label={tr("summary.security")}>
                  {levelText(
                    d.security_classification_level,
                    d.security_classification_level_other_nomenclature,
                    d.security_classification_level_other,
                  )}
                </Field>
                <Field label={tr("summary.distributions")}>{d.distribution.length}</Field>
                {d.type === "raw" && (
                  <Field label={tr("summary.schemaFields")}>{d.schema_fields.length}</Field>
                )}
                {d.type === "software" && (
                  <Field label={tr("outputs.repository")}>{d.repository_url}</Field>
                )}
              </dl>
              {d.keyword.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {d.keyword.map((k) => (
                    <Chip key={k} variant="neutral">
                      {k}
                    </Chip>
                  ))}
                </div>
              )}
              {d.preservation?.statement && (
                <p className="mt-3 text-xs text-muted-foreground">
                  <span className="font-medium">{tr("summary.preservation")}</span>{" "}
                  {d.preservation.statement}
                </p>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section title={tr("section.people")} onEdit={edit("people")}>
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              {tr("summary.contributors", { count: contributors.length })}
            </p>
            <ul className="space-y-2">
              {contributors.map((c) => (
                <li
                  key={c.contributor_id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/20 p-3"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {contributorFullName(c) || tr("summary.unnamed")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {c.role}
                      {c.email ? ` · ${c.email}` : ""}
                      {c.orcid ? ` · ORCID ${c.orcid}` : ""}
                    </p>
                  </div>
                  {c.is_contact && <Chip variant="ok">{tr("people.primaryContact")}</Chip>}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              {tr("summary.cost", { count: costs.length })}
            </p>
            {costs.length === 0 ? (
              <p className="text-sm text-muted-foreground">{tr("summary.noCost")}</p>
            ) : (
              <>
                <ul className="space-y-1.5">
                  {costs.map((c) => (
                    <li
                      key={c.cost_id}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <span>{c.title || tr("summary.untitledItem")}</span>
                      <span className="tabular-nums">
                        {c.value.toLocaleString()} {c.currency_code}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 border-t pt-2 text-right text-sm font-medium">
                  {tr("summary.total", {
                    amount: `${costTotal.toLocaleString()} ${costs[0]?.currency_code ?? ""}`,
                  })}
                </p>
              </>
            )}
          </div>
        </div>
      </Section>

      <Section title={tr("section.system")} onEdit={edit("system")}>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={tr("field.schema_version")}>
            {MADMP_SCHEMA_NAME} {MADMP_SCHEMA_VERSION}
          </Field>
          <Field label={tr("summary.project")}>
            {project?.project_name ?? draft.project_id}
          </Field>
        </dl>
      </Section>
    </div>
  );
};
