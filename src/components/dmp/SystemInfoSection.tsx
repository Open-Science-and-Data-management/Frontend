import React from "react";
import { translate as tr } from "@/i18n";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { dmpFieldPolicy } from "@/config/field-policy";
import {
  MADMP_SCHEMA_NAME,
  MADMP_SCHEMA_URI,
  MADMP_SCHEMA_VERSION,
} from "@/schemas/madmp/vocabularies";

export const SystemInfoSection: React.FC = () => {
  return (
    <div className="space-y-6">
      <FormField
        name="schema_version"
        label={tr("field.schema_version")}
        policy={dmpFieldPolicy.schema_version}
        lockedReason={tr("system.schemaLocked")}
      >
        {/* What the export writes, whatever an older saved plan recorded. */}
        <Input
          id="schema_version"
          value={`${MADMP_SCHEMA_NAME} ${MADMP_SCHEMA_VERSION}`}
          disabled
        />
      </FormField>
      <p className="text-xs text-muted-foreground">
        {tr("system.validates")}{" "}
        <a
          href={MADMP_SCHEMA_URI}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2 hover:text-foreground"
        >
          {tr("system.publishedSchema", { version: MADMP_SCHEMA_VERSION })}
        </a>
        .
      </p>
      <p className="text-xs text-muted-foreground">
        {tr("system.more")}
      </p>
    </div>
  );
};
