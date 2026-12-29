/** The deployed registry refuses a label longer than this, counted in Unicode code points. */
export const MAX_LABEL = 80;

/** What is sent to the registry. */
export const cleanLabel = (label: string) => label.trim();

/** Counts code points, as the contract does. `maxlength` counts UTF-16 units, and not in every browser. */
export function labelError(label: string): string | undefined {
  const length = Array.from(cleanLabel(label)).length;
  return length > MAX_LABEL ? `Shorten the label to ${MAX_LABEL} characters or fewer. It has ${length}.` : undefined;
}
