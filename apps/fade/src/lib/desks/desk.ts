import type { Stamp } from "../edits/edits";
import { Order, Schema } from "effect";
import { StoredPartSchema } from "../workspace/stored-grid";

/**
 * A workspace, as people call it: a project that is open, with its tiles where
 * they are for that work. It is a desk here, as a `Workspace` is a kind of work.
 */
export const DeskSchema = Schema.Struct({
  id: Schema.String,
  project: Schema.String,
  /** What it is called, once someone gave it a name of its own. */
  name: Schema.optional(Schema.String),
  /** The layout that it was started with: one of Fade's, or a saved one. */
  start: Schema.optional(Schema.String),
  /** What the address of the editor said there last. */
  at: Schema.Struct({
    workspace: Schema.optional(Schema.String),
    photos: Schema.optional(Schema.Literals(["all", "one"])),
    photo: Schema.optional(Schema.String),
    only: Schema.optional(Schema.String),
  }),
  /** For each place, where its panels are. */
  grids: Schema.Record(Schema.String, StoredPartSchema),
  madeAt: Schema.Number,
  usedAt: Schema.Number,
});
export type Desk = typeof DeskSchema.Type;

/** All that there are, by their ids. */
export type Desks = ReadonlyMap<string, Desk>;

const byId = Order.mapInput(Order.String, ({ id }: Desk) => id);
const byMaking = Order.combine(
  Order.mapInput(Order.Number, ({ madeAt }: Desk) => madeAt),
  byId,
);
const byUse = Order.combine(
  Order.flip(Order.mapInput(Order.Number, ({ usedAt }: Desk) => usedAt)),
  byId,
);

/** The oldest first, so that none moves as another one is used. */
export const inOrder = (desks: Desks): readonly Desk[] =>
  [...desks.values()].sort(byMaking);

export const lastUsedFirst = (desks: Desks): readonly Desk[] =>
  [...desks.values()].sort(byUse);

/** Where a project is open: the one asked for, or else the last one used. */
export function deskOf(
  desks: Desks,
  project: string,
  asked?: string,
): Desk | undefined {
  const wanted = asked === undefined ? undefined : desks.get(asked);
  return wanted?.project === project
    ? wanted
    : lastUsedFirst(desks).find((desk) => desk.project === project);
}

export const makeDesk = (
  desk: Pick<Desk, "project" | "at" | "grids" | "start">,
  stamp: Stamp,
): Desk => {
  const now = stamp.now();
  return { ...desk, id: stamp.id(), madeAt: now, usedAt: now };
};

/** As the one used last, also where a clock stands still or was set back. */
export const used = (desks: Desks, desk: Desk, stamp: Stamp): Desk => {
  const [last] = lastUsedFirst(desks);
  return last && last.id !== desk.id
    ? { ...desk, usedAt: Math.max(stamp.now(), last.usedAt + 1) }
    : desk;
};

/**
 * Which ones go when there are more than so many: those that nobody was at for
 * the longest. One with a name of its own stays.
 */
export const tooMany = (desks: Desks, most: number): readonly Desk[] =>
  lastUsedFirst(desks)
    .slice(most)
    .filter(({ name }) => name === undefined);
