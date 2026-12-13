import { datasetFieldPolicy, dmpFieldPolicy } from "@/config/field-policy";
import type { Bilingual, DccItem, DccOption } from "./types";

const isBlank = (text: Bilingual): boolean =>
  text.th.trim() === "" || text.en.trim() === "";

const checkWrites = (
  item: DccItem,
  option: DccOption,
  owners: Map<string, string>,
  problems: string[],
) => {
  for (const write of option.writes ?? []) {
    const where = `${item.id}/${option.id}`;
    const policy = (write.target === "plan" ? dmpFieldPolicy : datasetFieldPolicy)[
      write.field
    ];
    if (!policy) {
      problems.push(
        `${where}: write to ${write.target}.${write.field} is missing from the field policy`,
      );
    } else if (policy.permission === "locked") {
      problems.push(`${where}: write to locked field ${write.target}.${write.field}`);
    }
    const key = `${write.target}.${write.field}`;
    const owner = owners.get(key);
    if (owner === undefined) owners.set(key, item.id);
    else if (owner !== item.id) {
      problems.push(`${item.id}: writes ${key}, which item ${owner} also writes`);
    }
  }
};

const checkOption = (item: DccItem, option: DccOption, problems: string[]) => {
  const where = `${item.id}/${option.id}`;
  const texts: [string, Bilingual][] = [
    ["label", option.label],
    ["summary", option.summary],
    ...option.pros.map((p, i): [string, Bilingual] => [`pros[${i}]`, p]),
    ...option.cons.map((c, i): [string, Bilingual] => [`cons[${i}]`, c]),
  ];
  for (const [name, text] of texts) {
    if (isBlank(text)) problems.push(`${where}: empty th or en in ${name}`);
  }
  if (option.pros.length < 1 || option.pros.length > 3) {
    problems.push(`${where}: pros must have 1-3 entries, has ${option.pros.length}`);
  }
  if (option.cons.length < 1 || option.cons.length > 3) {
    problems.push(`${where}: cons must have 1-3 entries, has ${option.cons.length}`);
  }
};

export const validateRegistry = (items: DccItem[]): string[] => {
  const problems: string[] = [];
  const itemIds = new Set<string>();
  const owners = new Map<string, string>();

  for (const item of items) {
    if (itemIds.has(item.id)) problems.push(`${item.id}: duplicate item id`);
    itemIds.add(item.id);

    if (isBlank(item.prompt)) problems.push(`${item.id}: empty th or en in prompt`);
    if (item.hint && isBlank(item.hint)) {
      problems.push(`${item.id}: empty th or en in hint`);
    }

    if (item.kind === "confirm") {
      if (!item.confirmFields || item.confirmFields.length === 0) {
        problems.push(`${item.id}: confirm item has no confirmFields`);
      }
    } else if (!item.options || item.options.length < 2) {
      problems.push(`${item.id}: ${item.kind} item needs at least 2 options`);
    }
    if (item.kind !== "confirm" && item.options && item.options.length > 4) {
      problems.push(`${item.id}: ${item.kind} item has ${item.options.length} options, at most 4 allowed`);
    }

    const optionIds = new Set<string>();
    for (const option of item.options ?? []) {
      if (optionIds.has(option.id)) {
        problems.push(`${item.id}/${option.id}: duplicate option id`);
      }
      optionIds.add(option.id);
      checkOption(item, option, problems);
      checkWrites(item, option, owners, problems);
    }
  }
  return problems;
};
