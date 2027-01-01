import type { RecordPolicy } from "../policy";
import type { RecordOfFade } from "./record";
import type { Trouble } from "./trouble";
import { Duration } from "effect";
import { oldestOf, paceOf } from "./record";

/**
 * What the record comes down to for who uses Fade: what is wrong, in a few
 * kinds that each have words and something to do about it. Pure.
 */

/** What Fade says in its log, and what kind of trouble that is. */
const Told = {
  "An edit was refused": "change",
  "Could not answer the assistant": "assistant",
  "Could not change a photo": "change",
  "Could not change the chosen photos": "change",
  "Could not check a photo": "find",
  "Could not crop a photo": "change",
  "Could not draw for the assistant": "draw",
  "Could not draw the photo": "draw",
  "Could not draw the photo up close": "draw",
  "Could not export a photo": "export",
  "Could not fill a part of a photo": "change",
  "Could not find the bodies in a photo": "find",
  "Could not find the hands in a photo": "find",
  "Could not find the people in a photo": "find",
  "Could not keep the effect": "save",
  "Could not list the folder": "folder",
  "Could not load the edits": "load",
  "Could not match a body to its face": "change",
  "Could not match a photo": "change",
  "Could not open the picture of a backdrop": "draw",
  "Could not read the colors of the photo": "draw",
  "Could not remove an object": "change",
  "Could not remove people from the background": "change",
  "Could not save the edits": "save",
  "Could not save the edits of the assistant": "save",
  "Could not sort the photos": "find",
  "Could not undo a change": "change",
  "Fade ended in the middle of its work": "ended",
} as const;

export type TroubleKind = (typeof Told)[keyof typeof Told] | "unexpected";

const kinds: ReadonlyMap<string, TroubleKind> = new Map(Object.entries(Told));

/** What has no kind of its own is something that nobody expected. */
export const kindOf = ({ text }: Pick<Trouble, "text">): TroubleKind =>
  kinds.get(text) ?? "unexpected";

/** One thing that is wrong. */
export type Sign =
  /** The photo engine has been at one thing for too long. */
  | { readonly kind: "stuck"; readonly since: number }
  /** The screen stood still while something was dragged. */
  | { readonly kind: "slow" }
  | {
      readonly kind: TroubleKind;
      /** When it was last, in milliseconds. */
      readonly at: number;
      readonly times: number;
    };

/** All in milliseconds, as a clock tells them. */
export interface Times {
  readonly now: number;
  /** When the page was loaded. */
  readonly loaded: number;
  /** When the photo engine was last started again. */
  readonly restarted: number;
}

/** What helped is not asked for again: older ones are only in the list. */
const overSince = (kind: TroubleKind, { loaded, restarted }: Times): number =>
  kind === "draw" ? Math.max(loaded, restarted) : loaded;

/** What the photo engine is asked for, and what a restart of it can help. */
const EngineWork: ReadonlySet<string> = new Set([
  ...["exif", "gpu", "load", "render", "thumbnail"],
]);

/** The last drags say how it is now. */
const LastDrags = 3;

function stuckOf(
  { running }: RecordOfFade,
  { now }: Times,
  { stuckAfter }: Pick<RecordPolicy, "stuckAfter">,
): readonly Sign[] {
  const oldest = oldestOf(
    new Map([...running].filter(([, { name }]) => EngineWork.has(name))),
  );
  return oldest && now - oldest.since >= Duration.toMillis(stuckAfter)
    ? [{ kind: "stuck", since: oldest.since }]
    : [];
}

function slowOf(
  { drags }: RecordOfFade,
  { fewestFrames }: Pick<RecordPolicy, "fewestFrames">,
): readonly Sign[] {
  const pace = paceOf(drags.slice(-LastDrags));
  return pace && pace.framesPerSecond < fewestFrames ? [{ kind: "slow" }] : [];
}

/** Each kind once, the last one first. */
function wrongOf(troubles: readonly Trouble[], clock: Times): readonly Sign[] {
  const byKind = new Map<TroubleKind, { at: number; times: number }>();
  for (const trouble of troubles) {
    const kind = kindOf(trouble);
    if (trouble.at < overSince(kind, clock)) continue;
    const { at, times } = byKind.get(kind) ?? { at: trouble.at, times: 0 };
    byKind.set(kind, {
      at: Math.max(at, trouble.at),
      times: times + trouble.times,
    });
  }
  return Array.from(byKind, ([kind, seen]) => ({ kind, ...seen }));
}

/** Everything that is wrong, what is so right now first. None if all is well. */
export const signsOf = (
  record: RecordOfFade,
  times: Times,
  policy: Pick<RecordPolicy, "stuckAfter" | "fewestFrames">,
): readonly Sign[] => [
  ...stuckOf(record, times, policy),
  ...wrongOf(record.troubles, times),
  ...slowOf(record, policy),
];

/** What puts it right, where one press can. */
export type Remedy = "reload" | "restart";

const remedies: Readonly<Partial<Record<Sign["kind"], Remedy>>> = {
  ...{ draw: "restart", stuck: "restart" },
  ...{ load: "reload", unexpected: "reload" },
};

export const remedyOf = ({ kind }: Sign): Remedy | undefined => remedies[kind];
