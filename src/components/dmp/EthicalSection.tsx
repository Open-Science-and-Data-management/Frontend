import React from "react";
import { translate as tr } from "@/i18n";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { FormField } from "@/components/ui/form-field";
import { InlineSuggestion } from "@/components/dmp/InlineSuggestion";
import { dmpFieldPolicy } from "@/config/field-policy";
import { isRegenerating, useDmpStore } from "@/store/dmpStore";
import { dmpDraftSchema } from "@/schemas/dmp";
import { useRoutePlanId } from "@/routes/planRoutes";

/** Empty is fine — the report is optional; anything else must parse as a URL. */
const isValidReportUrl = (value: string | undefined) =>
  !value || dmpDraftSchema.shape.ethical_issues_report.safeParse(value).success;

export const EthicalSection: React.FC = () => {
  const { draft, setField, regenerateField, regenerating } =
    useDmpStore();
  const dmpId = useRoutePlanId();

  return (
    <div className="space-y-6">
      <FormField
        name="ethical_issues_exist"
        label={tr("ethical.involved")}
        policy={dmpFieldPolicy.ethical_issues_exist}
        required
      >
        <div className="flex items-center gap-3">
          <Toggle
            id="ethical_issues_exist"
            checked={draft.ethical_issues_exist ?? false}
            onCheckedChange={(checked) =>
              setField(dmpId, "ethical_issues_exist", checked)
            }
          />
          <span className="text-sm text-muted-foreground">
            {draft.ethical_issues_exist ? tr("ethical.yes") : tr("ethical.no")}
          </span>
        </div>
      </FormField>

      {draft.ethical_issues_exist && (
        <>
          <FormField
            name="ethical_issues_description"
            label={tr("field.ethical_issues_description")}
            policy={dmpFieldPolicy.ethical_issues_description}
            required
            hasText={Boolean(draft.ethical_issues_description?.trim())}
            onRegenerate={(direction) =>
              regenerateField(dmpId, 
                "ethical_issues_description",
                tr("field.ethical_issues_description"),
                direction,
              )
            }
            isRegenerating={isRegenerating(
              regenerating,
              dmpId,
              "ethical_issues_description",
            )}
            suggestion={
              <InlineSuggestion
                match={{ path: "ethical_issues_description" }}
                currentValue={draft.ethical_issues_description}
              />
            }
          >
            <Textarea
              id="ethical_issues_description"
              rows={3}
              value={draft.ethical_issues_description ?? ""}
              onChange={(e) =>
                setField(dmpId, "ethical_issues_description", e.target.value)
              }
              placeholder={tr("ethical.descriptionPlaceholder")}
            />
          </FormField>

          <FormField
            name="ethical_issues_report"
            label={tr("field.ethical_issues_report")}
            policy={dmpFieldPolicy.ethical_issues_report}
            hint={tr("ethical.reportHint")}
          >
            <Input
              id="ethical_issues_report"
              type="url"
              value={draft.ethical_issues_report ?? ""}
              invalid={!isValidReportUrl(draft.ethical_issues_report)}
              onChange={(e) =>
                setField(dmpId, "ethical_issues_report", e.target.value)
              }
              placeholder="https://ethics.university.edu/approvals/2025-041"
            />
            {!isValidReportUrl(draft.ethical_issues_report) && (
              <p className="mt-1 text-xs text-destructive" role="alert">
                {tr("ethical.fullUrl")}
              </p>
            )}
          </FormField>
        </>
      )}

      <FormField
        name="indigenous_considerations"
        label={tr("ethical.indigenous")}
        policy={dmpFieldPolicy.indigenous_considerations}
      >
        <Textarea
          id="indigenous_considerations"
          rows={2}
          value={draft.indigenous_considerations ?? ""}
          onChange={(e) =>
            setField(dmpId, "indigenous_considerations", e.target.value)
          }
          placeholder={tr("ethical.leaveBlank")}
        />
      </FormField>
    </div>
  );
};
