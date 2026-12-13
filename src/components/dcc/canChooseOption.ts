/** In pick mode an option can't be chosen until at least one dataset is ticked. */
export const canChooseOption = (args: {
  scope: "all" | "some";
  selected: string[];
}): boolean => args.scope === "all" || args.selected.length > 0;
