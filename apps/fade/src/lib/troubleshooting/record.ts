import type { RecordPolicy } from "../policy";
import type { Trouble } from "./trouble";
import { withTrouble } from "./trouble";

/**
 * What Fade notes about itself while it is used, as data: what went wrong, how
 * long each kind of work took, and how smooth a drag was. Nothing here says
 * which photo it was.
 */

/** All that was asked by one name, mostly of a worker. */
export interface Work {
  readonly count: number;
  readonly failed: number;
  /** The class of the last error. */
  readonly failure?: string;
  /** In milliseconds, the last ones. */
  readonly took: readonly number[];
}

export interface Running {
  readonly name: string;
  /** When it was asked, in milliseconds. */
  readonly since: number;
}

/** One drag: how often the screen could change meanwhile. */
export interface Drag {
  readonly frames: number;
  /** In milliseconds. */
  readonly lasted: number;
  /** The longest that the screen stood still. */
  readonly longest: number;
  /** How long each of the last frames took. */
  readonly gaps: readonly number[];
}

/** One request that is over, and when it was. In milliseconds. */
export interface Past extends Running {
  readonly until: number;
  readonly ending: Ending["_tag"];
}

export interface RecordOfFade {
  readonly troubles: readonly Trouble[];
  readonly work: ReadonlyMap<string, Work>;
  readonly running: ReadonlyMap<string, Running>;
  /** The last requests, in the order that they ended. */
  readonly past: readonly Past[];
  readonly drags: readonly Drag[];
}

export const emptyRecord: RecordOfFade = {
  ...{ troubles: [], work: new Map(), running: new Map() },
  ...{ past: [], drags: [] },
};

export type Ending =
  | { readonly _tag: "done" }
  /** Nobody waited for it any more. */
  | { readonly _tag: "stopped" }
  | { readonly _tag: "failed"; readonly name: string };

export type Note =
  | ({ readonly _tag: "started"; readonly id: string } & Running)
  | {
      readonly _tag: "ended";
      readonly id: string;
      readonly at: number;
      readonly ending: Ending;
    }
  | { readonly _tag: "trouble"; readonly trouble: Trouble }
  | { readonly _tag: "dragged"; readonly drag: Drag }
  | { readonly _tag: "clear" }
  /** From here on nobody hears how it goes on. */
  | { readonly _tag: "left" };

/** How much of each kind is kept. The oldest is forgotten first. */
type NotedPolicy = Pick<RecordPolicy, "times" | "drags" | "past" | "troubles">;

export const last = <A>(
  all: readonly A[],
  next: A,
  most: number,
): readonly A[] => [...all, next].slice(-most);

const without = <V>(map: ReadonlyMap<string, V>, id: string) =>
  new Map([...map].filter(([key]) => key !== id));

const noWork: Work = { count: 0, failed: 0, took: [] };

/** What was stopped says nothing about how long it takes. */
function addWork(
  work: Work,
  { took, ending }: { readonly took: number; readonly ending: Ending },
  { times }: Pick<RecordPolicy, "times">,
): Work {
  switch (ending._tag) {
    case "stopped":
      return work;
    case "failed":
      return {
        ...{ ...work, count: work.count + 1, failed: work.failed + 1 },
        failure: ending.name,
      };
    case "done":
      return {
        ...{ ...work, count: work.count + 1 },
        took: last(work.took, took, times),
      };
  }
}

export function note(
  record: RecordOfFade,
  next: Note,
  most: NotedPolicy,
): RecordOfFade {
  switch (next._tag) {
    case "started": {
      const { id, name, since } = next;
      const running = new Map(record.running).set(id, { name, since });
      return { ...record, running };
    }
    case "ended": {
      const { id, at, ending } = next;
      const started = record.running.get(id);
      if (!started) return record;
      const { name, since } = started;
      const until = Math.max(since, at);
      const before = record.work.get(name) ?? noWork;
      const after = addWork(before, { took: until - since, ending }, most);
      return {
        ...record,
        running: without(record.running, id),
        past: last(
          record.past,
          { name, since, until, ending: ending._tag },
          most.past,
        ),
        work:
          after === before
            ? record.work
            : new Map(record.work).set(name, after),
      };
    }
    case "trouble": {
      const troubles = withTrouble(record.troubles, next.trouble, most);
      return { ...record, troubles };
    }
    case "dragged":
      return { ...record, drags: last(record.drags, next.drag, most.drags) };
    case "clear":
      // What runs still ends, and is counted then.
      return { ...emptyRecord, running: record.running };
    case "left":
      return { ...record, running: emptyRecord.running };
  }
}

export interface Spread {
  readonly median: number;
  readonly slowest: number;
}

export function spreadOf(times: readonly number[]): Spread | null {
  const sorted = [...times].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const slowest = sorted.at(-1);
  return median === undefined || slowest === undefined
    ? null
    : { median, slowest };
}

export interface Pace {
  readonly framesPerSecond: number;
  readonly longest: number;
}

/** How smooth the last drags were together. */
export function paceOf(drags: readonly Drag[]): Pace | null {
  const sum = (of: (drag: Drag) => number) =>
    drags.reduce((total, drag) => total + of(drag), 0);
  const lasted = sum(({ lasted }) => lasted);
  if (lasted <= 0) return null;
  return {
    framesPerSecond: (sum(({ frames }) => frames) * 1000) / lasted,
    longest: Math.max(...drags.map(({ longest }) => longest)),
  };
}

/** What has been running the longest. */
export const oldestOf = (
  running: ReadonlyMap<string, Running>,
): Running | null =>
  [...running.values()].reduce<Running | null>(
    (oldest, one) => (oldest && oldest.since <= one.since ? oldest : one),
    null,
  );
