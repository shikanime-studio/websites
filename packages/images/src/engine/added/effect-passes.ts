/**
 * An added effect can draw in several passes: each makes a drawing of its own,
 * which those after it read. Here is in which order, how far they look, and for
 * how long each drawing is kept, as one of a large photo takes much memory.
 */

/** How many passes an effect can have before its last one. */
export const MostPasses = 8;

/** How often an effect draws in all, with every round of its passes. */
export const MostDraws = 64;

/** How many drawings may be kept at once, beside the photo and the result. */
export const MostKept = 3;

/** A pass, by what there is to know before it is drawn. */
export interface PassPlan {
  readonly name: string;
  /** Names of passes before it, or its own if it is drawn several times. */
  readonly reads: readonly string[];
  /** How many times it is drawn, each time from what it drew before. */
  readonly times: number;
}

/** Passes in their order, and what the last one reads. */
export interface PassesPlan {
  readonly passes: readonly PassPlan[];
  readonly reads: readonly string[];
}

/** Whether every pass only reads what is there by then. */
export function readsWhatIsThere({ passes, reads }: PassesPlan): boolean {
  const there = new Set<string>();
  for (const { name, reads, times } of passes) {
    if (there.has(name)) return false;
    const isThere = (read: string) =>
      there.has(read) || (read === name && times > 1);
    if (!reads.every(isThere)) return false;
    there.add(name);
  }
  return reads.every((read) => there.has(read));
}

/** Without the passes that change nothing in the end. */
export function neededPasses({
  passes,
  reads,
}: PassesPlan): readonly PassPlan[] {
  const needed = new Set(reads);
  const kept: PassPlan[] = [];
  for (const pass of [...passes].reverse()) {
    if (!needed.has(pass.name)) continue;
    pass.reads.forEach((read) => needed.add(read));
    kept.unshift(pass);
  }
  return kept;
}

export interface PassStep extends PassPlan {
  /** The drawings that nobody reads after it. */
  readonly done: readonly string[];
}

/** What to draw in which order, and what to let go of after each. */
export function stepsOf(plan: PassesPlan): readonly PassStep[] {
  const passes = neededPasses(plan);
  return passes.map((pass, index) => {
    const later = new Set([
      ...plan.reads,
      ...passes.slice(index + 1).flatMap(({ reads }) => reads),
    ]);
    const done = new Set(pass.reads.filter((read) => !later.has(read)));
    done.delete(pass.name);
    return { ...pass, done: [...done] };
  });
}

/** How many drawings there are at the time when there are most. */
export function mostKept(plan: PassesPlan): number {
  let kept = 0;
  let most = 0;
  for (const { times, done } of stepsOf(plan)) {
    // One is drawn from the one before it, which is only then let go.
    most = Math.max(most, kept + Math.min(times, 2));
    kept += 1 - done.length;
  }
  return most;
}

export const drawsOf = ({ passes }: PassesPlan): number =>
  passes.reduce((sum, { times }) => sum + times, 1);

/**
 * How far the result looks from a pixel: along the way through the passes that
 * leads furthest. `farOf` says it of one drawing, or nothing if it isn't known.
 */
export function furthest(
  { passes, reads }: PassesPlan,
  farOf: (name: string | null) => number | undefined,
): number | undefined {
  const known = new Map<string, number>();
  const to = (own: number | undefined, reads: readonly string[]) =>
    own === undefined
      ? Infinity
      : own + Math.max(0, ...reads.map((read) => known.get(read) ?? 0));
  for (const { name, reads, times } of passes) {
    const own = farOf(name);
    known.set(name, to(own === undefined ? own : own * times, reads));
  }
  const far = to(farOf(null), reads);
  return far === Infinity ? undefined : far;
}
