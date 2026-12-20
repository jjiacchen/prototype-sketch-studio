/** Reads the named text values from a link's query, leaving out any that are missing. */
export function textParams<K extends string>(
  search: Record<string, unknown>,
  keys: readonly K[],
): { [P in K]?: string } {
  const result: { [P in K]?: string } = {};
  for (const key of keys) {
    const value = search[key];
    if (typeof value === "string" && value) result[key] = value;
  }
  return result;
}
