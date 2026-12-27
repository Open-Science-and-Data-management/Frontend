import type { Coverage } from "@/api/aiApi";
import { ORCID, isValidEmail } from "@/schemas/contributor";
import { DomainKeyEnum } from "@/schemas/dataset/domain-profiles";
import { MADMP_SCHEMA_VERSION } from "@/schemas/madmp/vocabularies";
import type { Dataset } from "@/types/dataset";
import type { DmpDraft } from "@/types/dmp";
import { fromDayString } from "@/utils/calendarDate";

/** What the backend read out of a proposal. A missing key wasn't in it. */
export interface ProposalAnalysis {
  general_info?: {
    title?: string;
    description?: string;
    language?: string;
    begin_date?: string;
    end_date?: string;
  };
  research_outputs?: {
    title: string;
    description?: string;
    keyword?: string[];
    type: Dataset["type"];
    domain?: string;
    schema_fields?: { name: string; description?: string }[];
  }[];
  ethics?: {
    ethical_issues_exist: boolean;
    ethical_issues_description?: string;
    ethical_issues_report?: string;
  };
  participants?: {
    title?: string;
    name: string;
    surname?: string;
    role: string;
    email?: string;
    orcid?: string;
  }[];
  expenses?: { title: string; description?: string }[];
}

const makeId = () => Math.random().toString(36).substring(2, 10);

const webLink = (value?: string) =>
  value && /^https?:\/\/\S+$/i.test(value) && URL.canParse(value)
    ? value
    : undefined;

const domainKey = (value?: string): Dataset["domain"] => {
  const parsed = DomainKeyEnum.safeParse(
    value
      ?.trim()
      .toLowerCase()
      .replace(/[^a-z]+/g, "_"),
  );
  return parsed.success ? parsed.data : "generic";
};

/**
 * The analysis as an editable draft. Whatever the proposal didn't say is left
 * for the researcher: blank, or "unknown" where the form needs an answer —
 * never a guess dressed up as one. Amounts of money are always theirs.
 */
export const draftFromAnalysis = (
  analysis: ProposalAnalysis,
  emptyDataset: (type: Dataset["type"]) => Dataset,
): DmpDraft => {
  const info = analysis.general_info ?? {};
  return {
    title: info.title,
    description: info.description,
    // "th-TH" and "th" are the same choice in the form.
    language: info.language?.split("-")[0].toLowerCase(),
    begin_date: fromDayString(info.begin_date ?? ""),
    end_date: fromDayString(info.end_date ?? ""),
    ethical_issues_exist: analysis.ethics?.ethical_issues_exist,
    ethical_issues_description: analysis.ethics?.ethical_issues_description,
    ethical_issues_report: webLink(analysis.ethics?.ethical_issues_report),
    contributor: (analysis.participants ?? []).map((person) => ({
      contributor_id: makeId(),
      title: person.title,
      name: person.name,
      surname: person.surname,
      role: person.role,
      email: isValidEmail(person.email) ? (person.email ?? "") : "",
      orcid:
        person.orcid && ORCID.test(person.orcid) ? person.orcid : undefined,
      is_contact: false,
    })),
    cost: (analysis.expenses ?? []).map((item) => ({
      cost_id: makeId(),
      title: item.title,
      description: item.description,
      value: 0,
      currency_code: "THB",
    })),
    dataset: (analysis.research_outputs ?? []).map((output) => {
      const dataset: Dataset = {
        ...emptyDataset(output.type),
        title: output.title,
        description: output.description,
        keyword: output.keyword ?? [],
        domain: domainKey(output.domain),
        personal_data: "unknown",
        sensitive_data: "unknown",
      };
      if (dataset.type === "raw")
        dataset.schema_fields = (output.schema_fields ?? []).map((field) => ({
          ...field,
          type: "",
        }));
      return dataset;
    }),
    schema_version: MADMP_SCHEMA_VERSION,
  };
};

/** Too thin to work from: the page asks questions instead of moving on. */
export const coverageOf = (draft: DmpDraft): Coverage =>
  draft.title && draft.dataset?.length ? "ok" : "low";
