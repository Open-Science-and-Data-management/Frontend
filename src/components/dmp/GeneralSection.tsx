import React from "react";
import { translate as tr, useLocale, type Locale } from "@/i18n";
import { dayString, fromDayString } from "@/utils/calendarDate";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { FormField } from "@/components/ui/form-field";
import { InlineSuggestion } from "@/components/dmp/InlineSuggestion";
import { dmpFieldPolicy } from "@/config/field-policy";
import { IdentifierType, LANGUAGE_CODES } from "@/schemas/shared";
import { isRegenerating, useDmpStore } from "@/store/dmpStore";
import type { RegenerateDirection } from "@/api/aiApi";
import { useRoutePlanId } from "@/routes/planRoutes";

const toDateInputValue = (d: Date | undefined) => dayString(d);
/** The browser's own names for languages. It may not have every one. */
const languageNamer = (locale: Locale) => {
  const names = new Intl.DisplayNames([locale], { type: "language" });
  return (code: string) => {
    try {
      const name = names.of(code);
      return name && name !== code ? name : undefined;
    } catch {
      return undefined;
    }
  };
};

/**
 * The languages to choose from, named and sorted in the chosen language. The
 * same ones whichever it is: one with no name in it keeps its English name.
 */
const languageChoices = (locale: Locale) => {
  const english = languageNamer("en");
  const own = languageNamer(locale);
  return LANGUAGE_CODES.flatMap((code) => {
    const label = english(code) && (own(code) ?? english(code));
    return label ? [{ code, label }] : [];
  }).sort((a, b) => a.label.localeCompare(b.label, locale));
};

export const GeneralSection: React.FC = () => {
  const { draft, regenerating, setField, regenerateField } =
    useDmpStore();
  const dmpId = useRoutePlanId();
  const locale = useLocale();
  const choices = React.useMemo(() => languageChoices(locale), [locale]);
  // Only what the analysis reported. Absent, the fields make no claim about
  // where their values came from.
  const provenance = useDmpStore((s) => s.provenance);

  const runRegenerate =
    (key: "title" | "description", label: string) =>
    (direction: RegenerateDirection) =>
      regenerateField(dmpId, key, label, direction);

  return (
    <div className="space-y-6">
      <FormField
        name="title"
        label={tr("field.title")}
        policy={dmpFieldPolicy.title}
        required
        provenance={provenance?.title}
        onRegenerate={runRegenerate("title", tr("field.title"))}
        isRegenerating={isRegenerating(regenerating, dmpId, "title")}
        suggestion={
          <InlineSuggestion
            match={{ path: "title" }}
            currentValue={draft.title}
          />
        }
      >
        <Input
          id="title"
          value={draft.title ?? ""}
          onChange={(e) => setField(dmpId, "title", e.target.value)}
          placeholder={tr("general.titlePlaceholder")}
        />
      </FormField>

      <FormField
        name="description"
        label={tr("field.description")}
        policy={dmpFieldPolicy.description}
        required
        provenance={provenance?.description}
        onRegenerate={runRegenerate("description", tr("field.description"))}
        isRegenerating={isRegenerating(regenerating, dmpId, "description")}
        suggestion={
          <InlineSuggestion
            match={{ path: "description" }}
            currentValue={draft.description}
          />
        }
      >
        <Textarea
          id="description"
          rows={4}
          value={draft.description ?? ""}
          onChange={(e) => setField(dmpId, "description", e.target.value)}
          placeholder={tr("general.descriptionPlaceholder")}
        />
      </FormField>

      <FormField
        name="language"
        label={tr("field.language")}
        policy={dmpFieldPolicy.language}
        required
        provenance={provenance?.language}
        hint={tr("general.languageHint")}
      >
        <Select
          id="language"
          className="max-w-64"
          value={draft.language ?? ""}
          onChange={(e) => setField(dmpId, "language", e.target.value)}
        >
          <option value="" disabled>
            {tr("general.select")}
          </option>
          {/* Keep an existing value selectable even if it has no display name */}
          {draft.language &&
            !choices.some((o) => o.code === draft.language) && (
              <option value={draft.language}>{draft.language}</option>
            )}
          {choices.map((option) => (
            <option key={option.code} value={option.code}>
              {option.label} ({option.code})
            </option>
          ))}
        </Select>
      </FormField>

      <FormField
        name="alternate_identifier"
        label={tr("field.alternate_identifier")}
        policy={dmpFieldPolicy.alternate_identifier}
      >
        <div className="flex gap-2">
          <Input
            id="alternate_identifier"
            className="flex-1"
            placeholder={tr("general.identifierValue")}
            value={draft.alternate_identifier?.identifier ?? ""}
            onChange={(e) =>
              setField(dmpId, "alternate_identifier", {
                type: draft.alternate_identifier?.type ?? "doi",
                identifier: e.target.value,
              })
            }
          />
          <Select
            aria-label={tr("general.identifierType")}
            className="w-28"
            value={draft.alternate_identifier?.type ?? "doi"}
            onChange={(e) =>
              setField(dmpId, "alternate_identifier", {
                identifier: draft.alternate_identifier?.identifier ?? "",
                type: e.target.value as (typeof IdentifierType.options)[number],
              })
            }
          >
            {IdentifierType.options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </div>
      </FormField>

      <div className="grid grid-cols-2 gap-4">
        <FormField
          name="begin_date"
          label={tr("field.begin_date")}
          policy={dmpFieldPolicy.begin_date}
          required
          lockedReason={tr("general.lockedDate")}
        >
          <Input
            id="begin_date"
            type="date"
            value={toDateInputValue(draft.begin_date)}
            onChange={(e) =>
              setField(dmpId, "begin_date", fromDayString(e.target.value))
            }
          />
        </FormField>

        <FormField
          name="end_date"
          label={tr("field.end_date")}
          policy={dmpFieldPolicy.end_date}
          required
          lockedReason={tr("general.lockedDate")}
        >
          <Input
            id="end_date"
            type="date"
            value={toDateInputValue(draft.end_date)}
            onChange={(e) =>
              setField(dmpId, "end_date", fromDayString(e.target.value))
            }
          />
        </FormField>
      </div>
    </div>
  );
};
