/** Stepping through the layouts with a key held, as through open windows. */
export interface Switching {
  /** The ids of the layouts, the one that is used first. */
  readonly ids: readonly string[];
  /** Which of them is taken once the key is let go. */
  readonly at: number;
}

/** The one used now, then those used before it, and then all others. */
export function lastUsedFirst(
  ids: readonly string[],
  used: string,
  before: readonly string[],
): readonly string[] {
  const known = [used, ...before].filter((id) => ids.includes(id));
  return [...new Set([...known, ...ids])];
}

/** The next one. From the last it goes on with the first. */
export const stepOn = ({ ids, at }: Switching): Switching => ({
  ids,
  at: (at + 1) % Math.max(1, ids.length),
});
