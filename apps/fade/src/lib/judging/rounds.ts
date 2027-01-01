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
  /** Which of those the keys are for. */
  readonly at: number;
  /** Those in front that were picked or rejected at this table. */
  readonly answered: ReadonlySet<string>;
  readonly waiting: readonly A[];
}

export interface Round<A> extends Table<A> {
  /** The tables before, with the marks that the photos had there. */
  readonly past: ReadonlyArray<{
    readonly table: Table<A>;
    readonly marks: Marks;
  }>;
}

interface Outcome<A> {
  readonly table: Table<A>;
  readonly marks: Marks;
}

type MarkOf = (key: string) => Flag;

const nobody: ReadonlySet<string> = new Set();

export const dealTwo = <A>(pool: readonly A[]): Round<A> => ({
  ...{ front: pool.slice(0, 2), waiting: pool.slice(2) },
  ...{ at: 0, answered: nobody, past: [] },
});

interface TurnedOf<A> {
  readonly front: readonly A[];
  readonly at: number;
}

/** The keys are for another photo from now on. */
export const turnTo = <T extends TurnedOf<unknown>>(
  table: T,
  to: number,
): T => ({
  ...table,
  at: Math.max(0, Math.min(table.front.length - 1, to)),
});

/** The same photos, with the keys for the one that something was said of. */
export const turnToKey = <T extends TurnedOf<Judged>>(
  table: T,
  key: string,
): T =>
  turnTo(
    table,
    table.front.findIndex((one) => one.key === key),
  );

/**
 * A photo that is picked or rejected gives its place to the next. The other one
 * stays where it is, until something is said of it as well.
 */
export const answerOfTwo = <A extends Judged>(
  table: Table<A>,
  key: string,
  flag: Flag,
): Outcome<A> => {
  const marks: Marks = new Map([[key, flag]]);
  const turned = turnToKey(table, key);
  if (flag === "unmarked") return { table: turned, marks };
  const [next, ...waiting] = table.waiting;
  const front = table.front.flatMap((one) =>
    one.key !== key ? [one] : next ? [next] : [],
  );
  return { table: turnTo({ ...turned, front, waiting }, turned.at), marks };
};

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
    ...{ at: 0, answered: nobody },
  };
};

type SetOf = Parameters<typeof groupOf>[1];

export const dealGroup = <A extends Judged>(
  pool: readonly A[],
  setOf: SetOf,
): Round<A> => ({ ...groupOf(pool, setOf), past: [] });

/** The next photo that nothing was said of, after the one at a place. */
const nextUnanswered = <A extends Judged>(
  { front, at }: Table<A>,
  answered: ReadonlySet<string>,
): number => {
  const isOpen = ({ key }: A) => !answered.has(key);
  const after = front.findIndex((one, place) => place > at && isOpen(one));
  return after === -1 ? front.findIndex(isOpen) : after;
};

/** Marked photos stay, until each of the group is picked or rejected. */
export const answerOfGroup = <A extends Judged>(
  table: Table<A>,
  key: string,
  flag: Flag,
  setOf: SetOf,
): Outcome<A> => {
  const marks: Marks = new Map([[key, flag]]);
  const turned = turnToKey(table, key);
  const answered = new Set(table.answered);
  if (flag === "unmarked") {
    answered.delete(key);
    return { table: { ...turned, answered }, marks };
  }
  answered.add(key);
  if (answered.size === table.front.length)
    return { table: groupOf(table.waiting, setOf), marks };
  const at = nextUnanswered(turned, answered);
  return { table: { ...turned, at, answered }, marks };
};

/** Picks those of the group that are not rejected. */
export const keepRest = <A extends Judged>(
  { front, waiting }: Table<A>,
  markOf: MarkOf,
  setOf: SetOf,
): Outcome<A> => ({
  table: groupOf(waiting, setOf),
  marks: new Map(
    front
      .filter(({ key }) => markOf(key) !== "rejected")
      .map(({ key }) => [key, "picked"]),
  ),
});

/** The round after an outcome, which can be taken back. */
export const goOn = <A>(
  { past, ...table }: Round<A>,
  outcome: Outcome<A>,
  markOf: MarkOf,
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
