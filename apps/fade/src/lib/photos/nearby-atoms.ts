import type { Effect } from "effect/Effect";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "./fs";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { makeTurns } from "./turns";

/**
 * Which photos are on screen or close to it, so that their thumbnails are made
 * first. The others wait until someone scrolls to them.
 */

/** The photos that a list shows, and those beside them. */
export interface Nearby {
  readonly files: readonly FileItem[];
  /** The first and the last on screen, by their place in `files`. */
  readonly first: number;
  readonly last: number;
  /** How many more to load on both sides. */
  readonly beside: number;
}

/** How far each photo is from the screen, by its id: nothing for those on it. */
export function distancesOf({ files, first, last, beside }: Nearby) {
  const distances = new Map<string, number>();
  const end = Math.min(files.length - 1, last + beside);
  for (let i = Math.max(0, first - beside); i <= end; i++) {
    distances.set(files[i]!.id, Math.max(0, first - i, i - last));
  }
  return distances;
}

type Distances = ReadonlyMap<string, number>;

/** By the list that shows them. There can be two, such as a grid and a row. */
const distancesAtom = keepAlive(
  make<ReadonlyMap<string, Distances>>(new Map<string, Distances>()),
);

/**
 * Photos decoded at once. One of 45 megapixels takes 180 MB while it is, so a
 * phone has no room for many.
 */
const AtOnce = 3;

const turns = makeTurns(AtOnce);

/** What a list has near the screen from now on, or nothing once it is gone. */
export const nearbyAtom = writable(
  (get) => get(distancesAtom),
  (ctx, { list, nearby }: { list: string; nearby: Nearby | null }) => {
    const all = new Map(ctx.get(distancesAtom));
    if (nearby) all.set(list, distancesOf(nearby));
    else all.delete(list);
    ctx.set(distancesAtom, all);
    turns.look();
  },
);

/** Waits until this photo is the nearest one that is not loaded yet. */
export const inTurn = (item: FileItem, registry: AtomRegistry) => {
  const distance = () => {
    let least = Infinity;
    for (const distances of registry.get(distancesAtom).values()) {
      least = Math.min(least, distances.get(item.id) ?? Infinity);
    }
    return least;
  };
  return <A, E, R>(work: Effect<A, E, R>) => turns.take(work, distance);
};
