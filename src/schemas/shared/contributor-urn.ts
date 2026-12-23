import type { Contributor } from "@/schemas/contributor/contributor.schema";

export const contributorIdOf = (c: Pick<Contributor, "contributor_id">) =>
  c.contributor_id?.trim() || undefined;

export const contributorUrn = (dmpId: string, contributorId: string) =>
  `urn:thai-dmp:dmp:${encodeURIComponent(dmpId)}:contributor:${encodeURIComponent(contributorId)}`;

export const contributorsWithoutId = <
  T extends Pick<Contributor, "contributor_id">,
>(
  contributors: readonly T[],
): T[] => contributors.filter((c) => contributorIdOf(c) === undefined);
