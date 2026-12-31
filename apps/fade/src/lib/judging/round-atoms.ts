import type { Atom } from "effect/reactivity/Atom";
import type { FileItem } from "../photos/fs";
import type { Marks, Round, Verdict } from "./rounds";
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
import { dealGroup, dealTwo, goOn, judge, sift, takeBack } from "./rounds";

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
  | { readonly _tag: "judge"; readonly verdict: Verdict }
  | { readonly _tag: "sift"; readonly dropped: ReadonlySet<string> }
  | { readonly _tag: "undo" }
  /** Forget it, to begin with what has no mark by then. */
  | { readonly _tag: "leave" };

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
      const round = ctx.get(roundAtom(kind));
      const about = aboutOf((atom) => ctx.get(atom), kind);
      const next = (after: Round<FileItem>, marks: Marks) => {
        // First, as what is shown changes with the marks.
        const before = ctx.get(shownFilesAtom);
        ctx.set(begunAtom, { about, round: after });
        ctx.set(
          changeRatingsAtom,
          new Map(Array.from(marks, ([key, flag]) => [key, { flag }])),
        );
        ctx.set(settleShownAtom, before);
      };
      if (action._tag === "undo") {
        const before = takeBack(round);
        if (before) next(before.round, before.marks);
        return;
      }
      if (round.front.length === 0) return;
      const outcome =
        action._tag === "judge"
          ? judge(round, action.verdict)
          : sift(round, action.dropped, ctx.get(setOfAtom));
      const markOf = (key: string) => ctx.get(ratingAtom(key)).flag;
      next(goOn(round, outcome, markOf), outcome.marks);
    },
  ),
);
