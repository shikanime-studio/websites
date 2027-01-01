import type { Atom } from "effect/reactivity/Atom";
import type { FileItem } from "../photos/fs";
import type { Flag, RatingChange, RatingChanges } from "../ratings/ratings";
import type { Round } from "./rounds";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { viewOf } from "../library/filter";
import {
  filterAtom,
  settleShownAtom,
  shownFilesAtom,
} from "../library/shown-atoms";
import { isPhoto, tickedFilesAtom } from "../photos/chosen-atoms";
import { ratingAtom } from "../ratings/ratings-atoms";
import { changeRatingsAtom } from "../ratings/writing-atoms";
import { rememberShootAtom, sortedShootAtom } from "../shoot/findings-atoms";
import { openPlaceAtom } from "../ui-atoms";
import {
  answerOfGroup,
  answerOfTwo,
  dealGroup,
  dealTwo,
  goOn,
  keepRest,
  takeBack,
  turnTo,
  turnToKey,
} from "./rounds";

/** The two ways to put photos against each other. */
export type RoundKind = "duel" | "several";

/** A round that was begun, and what it is about. Elsewhere there is another. */
interface Begun {
  readonly about: readonly unknown[];
  readonly round: Round<FileItem>;
}
const begunAtom = keepAlive(make<Begun | null>(null));

/** Which photos are alike, once Sort has looked at them. */
const setOfAtom = make((get) => {
  get(rememberShootAtom);
  const sorted = get(sortedShootAtom);
  const sets = new Map(
    sorted?.by.sets.flatMap((set, at) =>
      set.map((index) => [sorted.files[index]!.key, at] as const),
    ),
  );
  return (key: string) => sets.get(key);
});

/**
 * Those that are ticked, or else those that are shown and have no mark yet. In
 * a view of marked photos it is about the marks they have.
 */
const poolAtom = make((get): readonly FileItem[] => {
  const ticked = get(tickedFilesAtom).filter(isPhoto);
  if (ticked.length > 1) return ticked;
  const shown = get(shownFilesAtom).filter(isPhoto);
  const view = viewOf(get(filterAtom));
  if (view === "picked" || view === "rejected") return shown;
  return shown.filter(({ key }) => get(ratingAtom(key)).flag === "unmarked");
});

const aboutOf = (
  get: <A>(atom: Atom<A>) => A,
  kind: RoundKind,
): readonly unknown[] => [
  kind,
  get(openPlaceAtom)?.vfs,
  viewOf(get(filterAtom)),
];

const isSame = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.every((one, at) => one === b[at]);

export type RoundAction =
  /** Stars or a mark for one of the photos in front. */
  | {
      readonly _tag: "rate";
      readonly key: string;
      readonly change: RatingChange;
    }
  /** Pick all in front that are not rejected, and go on. */
  | { readonly _tag: "keep" }
  /** Have the keys for another photo in front. */
  | { readonly _tag: "turnTo"; readonly at: number }
  | { readonly _tag: "undo" }
  /** Forget it, to begin with what has no mark by then. */
  | { readonly _tag: "leave" };

/** A round after an action, and what that changes of the ratings. */
interface Step {
  readonly round: Round<FileItem>;
  readonly changes: RatingChanges;
}

const flagsOf = (marks: ReadonlyMap<string, Flag>): RatingChanges =>
  new Map(Array.from(marks, ([key, flag]) => [key, { flag }]));

interface Known {
  readonly kind: RoundKind;
  readonly markOf: (key: string) => Flag;
  readonly setOf: (key: string) => number | undefined;
}

/** Stars leave the photos where they are, and a mark can be taken back. */
function rated(
  round: Round<FileItem>,
  { key, change }: Extract<RoundAction, { _tag: "rate" }>,
  { kind, markOf, setOf }: Known,
): Step | null {
  if (!round.front.some((one) => one.key === key)) return null;
  const { flag } = change;
  if (!flag)
    return { round: turnToKey(round, key), changes: new Map([[key, change]]) };
  const outcome =
    kind === "duel"
      ? answerOfTwo(round, key, flag)
      : answerOfGroup(round, key, flag, setOf);
  return {
    round: goOn(round, outcome, markOf),
    changes: new Map([[key, change]]),
  };
}

function stepOf(
  round: Round<FileItem>,
  action: Exclude<RoundAction, { _tag: "leave" }>,
  known: Known,
): Step | null {
  switch (action._tag) {
    case "rate":
      return rated(round, action, known);
    case "turnTo":
      return { round: turnTo(round, action.at), changes: new Map() };
    case "keep": {
      const outcome = keepRest(round, known.markOf, known.setOf);
      return {
        round: goOn(round, outcome, known.markOf),
        changes: flagsOf(outcome.marks),
      };
    }
    case "undo": {
      const before = takeBack(round);
      return before && { round: before.round, changes: flagsOf(before.marks) };
    }
  }
}

/**
 * A round of photos. Until something is decided it follows what is shown, as
 * marks may still be read from the files.
 */
export const roundAtom = family((kind: RoundKind) =>
  writable(
    (get): Round<FileItem> => {
      const begun = get(begunAtom);
      if (begun && isSame(begun.about, aboutOf(get, kind))) return begun.round;
      const pool = get(poolAtom);
      return kind === "duel" ? dealTwo(pool) : dealGroup(pool, get(setOfAtom));
    },
    (ctx, action: RoundAction) => {
      if (action._tag === "leave") {
        ctx.set(begunAtom, null);
        return;
      }
      const step = stepOf(ctx.get(roundAtom(kind)), action, {
        kind,
        markOf: (key) => ctx.get(ratingAtom(key)).flag,
        setOf: ctx.get(setOfAtom),
      });
      if (!step) return;
      // First, as what is shown changes with the ratings.
      const before = ctx.get(shownFilesAtom);
      const about = aboutOf((atom) => ctx.get(atom), kind);
      ctx.set(begunAtom, { about, round: step.round });
      if (step.changes.size === 0) return;
      ctx.set(changeRatingsAtom, step.changes);
      ctx.set(settleShownAtom, before);
    },
  ),
);
