import type { Flag } from "../ratings/ratings";

/**
 * Going through photos by putting them against each other. Every photo is
 * marked on the way, so that who stops goes on with those that are not.
 */

/** What is told apart: any photo, by its key. */
interface Judged {
  readonly key: string;
}

export type Marks = ReadonlyMap<string, Flag>;

interface Table<A> {
  /** Those that are looked at now. With none, there is nothing left to do. */
  readonly front: readonly A[];
  readonly waiting: readonly A[];
  /** Which of two came last, and so stays if both are good. */
  readonly newest: 0 | 1;
}

export interface Round<A> extends Table<A> {
  /** The tables before, with the marks that the photos had there. */
  readonly past: ReadonlyArray<{
    readonly table: Table<A>;
    readonly marks: Marks;
  }>;
}

/** Which of two photos is the better one. */
export type Verdict = "first" | "second" | "both" | "neither";

interface Outcome<A> {
  readonly table: Table<A>;
  readonly marks: Marks;
}

/** Two photos, or none when there are not two left. */
const twoOf = <A>(waiting: readonly A[]): Table<A> => {
  const isEnough = waiting.length > 1;
  return {
    front: isEnough ? waiting.slice(0, 2) : [],
    waiting: isEnough ? waiting.slice(2) : [],
    newest: 1,
  };
};

export const dealTwo = <A>(pool: readonly A[]): Round<A> => ({
  ...twoOf(pool),
  past: [],
});

/**
 * The better one stays and meets the next, and the other one is rejected. Of two
 * good ones the later stays, as the next photo is more like it. The last one to
 * stay is picked.
 */
export function judge<A extends Judged>(
  { front, waiting, newest }: Table<A>,
  verdict: Verdict,
): Outcome<A> {
  const [first, second] = front;
  if (!first || !second)
    return { table: { front, waiting, newest }, marks: new Map() };
  if (verdict === "neither") {
    const marks = new Map(front.map(({ key }) => [key, "rejected"] as const));
    return { table: twoOf(waiting), marks };
  }
  const staysAt = verdict === "both" ? newest : verdict === "first" ? 0 : 1;
  const stays = staysAt === 0 ? first : second;
  const goes = staysAt === 0 ? second : first;
  const marks = new Map<string, Flag>([
    [goes.key, verdict === "both" ? "picked" : "rejected"],
  ]);
  const [next, ...rest] = waiting;
  if (!next) {
    marks.set(stays.key, "picked");
    return { table: { front: [], waiting: [], newest }, marks };
  }
  return {
    table: {
      front: staysAt === 0 ? [stays, next] : [next, stays],
      waiting: rest,
      newest: staysAt === 0 ? 1 : 0,
    },
    marks,
  };
}

/** How many photos are looked at together, and how many that are alike. */
const Together = 4;
const MostAlike = 6;

/** Those that are alike as the first is, or else those that come next. */
const groupOf = <A extends Judged>(
  pool: readonly A[],
  setOf: (key: string) => number | undefined,
): Table<A> => {
  const [first] = pool;
  const set = first && setOf(first.key);
  const alike =
    set === undefined ? [] : pool.filter(({ key }) => setOf(key) === set);
  const front =
    alike.length > 1 ? alike.slice(0, MostAlike) : pool.slice(0, Together);
  const taken = new Set(front.map(({ key }) => key));
  return {
    front,
    waiting: pool.filter(({ key }) => !taken.has(key)),
    newest: 1,
  };
};

type SetOf = Parameters<typeof groupOf>[1];

export const dealGroup = <A extends Judged>(
  pool: readonly A[],
  setOf: SetOf,
): Round<A> => ({ ...groupOf(pool, setOf), past: [] });

/** Rejects those that were dropped, and picks the others of the group. */
export const sift = <A extends Judged>(
  { front, waiting }: Table<A>,
  dropped: ReadonlySet<string>,
  setOf: SetOf,
): Outcome<A> => ({
  table: groupOf(waiting, setOf),
  marks: new Map(
    front.map(({ key }) => [key, dropped.has(key) ? "rejected" : "picked"]),
  ),
});

/** The round after an outcome, which can be taken back. */
export const goOn = <A>(
  { past, ...table }: Round<A>,
  outcome: Outcome<A>,
  markOf: (key: string) => Flag,
): Round<A> => ({
  ...outcome.table,
  past: [
    ...past,
    {
      table,
      marks: new Map(
        Array.from(outcome.marks.keys(), (key) => [key, markOf(key)]),
      ),
    },
  ],
});

/** One step back, with the marks as they were, or nothing at the start. */
export function takeBack<A>({ past }: Round<A>): {
  readonly round: Round<A>;
  readonly marks: Marks;
} | null {
  const last = past.at(-1);
  if (!last) return null;
  return {
    round: { ...last.table, past: past.slice(0, -1) },
    marks: last.marks,
  };
}
