import type { Changes } from "../edits/plot-points";
import type { Point } from "../photos/zoom";
import type { Grip, Reading, Went } from "./pull";
import * as Machine from "@shikanime-studio/std/machine";
import { Data } from "effect";

/** What is done with a grip, and how to take that back. */
export interface Held {
  readonly grip: Grip;
  readonly module: string;
  readonly undo: Changes;
}

/** A press on the photo, from where it began until it is let go. */
export type Hold = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Free: {};
  /** The color is being read. A quick drag can be over before it is. */
  Waiting: {
    readonly at: Point;
    readonly went: Went;
    readonly isLetGo: boolean;
  };
  Holding: { readonly at: Point; readonly went: Went; readonly held: Held };
  /** There is nothing to change for this color: a gray has no hue. */
  Empty: { readonly at: Point; readonly went: Went };
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Hold = Data.taggedEnum<Hold>();

export type HoldEvent = Data.TaggedEnum<{
  Press: { readonly at: Point };
  Move: { readonly went: Went };
  Grasp: { readonly held: Held | null };
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Release: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Cancel: {};
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const HoldEvent = Data.taggedEnum<HoldEvent>();

const Nowhere: Went = { across: 0, up: 0 };

const moved = (hold: Hold, went: Went): Hold => {
  if (hold._tag === "Holding" || hold._tag === "Empty") {
    return { ...hold, went };
  }
  return hold._tag === "Waiting" && !hold.isLetGo ? { ...hold, went } : hold;
};

const grasped = (hold: Hold, held: Held | null): Hold => {
  if (hold._tag !== "Waiting") return hold;
  const { at, went, isLetGo } = hold;
  if (isLetGo) return Hold.Free();
  return held ? Hold.Holding({ at, went, held }) : Hold.Empty({ at, went });
};

const released = (hold: Hold): Hold =>
  hold._tag === "Waiting" ? { ...hold, isLetGo: true } : Hold.Free();

/** Every event leads to a hold, from every hold. */
export const next = (hold: Hold, event: HoldEvent): Hold =>
  HoldEvent.$match(event, {
    Press: ({ at }) => Hold.Waiting({ at, went: Nowhere, isLetGo: false }),
    Move: ({ went }) => moved(hold, went),
    Grasp: ({ held }) => grasped(hold, held),
    Release: () => released(hold),
    Cancel: () => Hold.Free(),
  });

export const initial: Hold = Hold.Free();

/** What a drag came to so far, to show where it began. */
export const readingOf = (hold: Hold): Reading | null =>
  hold._tag === "Holding" ? hold.held.grip.pull(hold.went).reading : null;

export const holdMachine = () =>
  Machine.make<Hold, HoldEvent>({ initial, next });
