/** Stepping through things with a key held, as through open windows. */
export interface Switching {
  /** Their ids, the one in sight first. */
  readonly ids: readonly string[];
  /** Which of them is taken once the key is let go. */
  readonly at: number;
}

/** The next one. From the last it goes on with the first. */
export const stepOn = ({ ids, at }: Switching): Switching => ({
  ids,
  at: (at + 1) % Math.max(1, ids.length),
});
