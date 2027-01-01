import { Schema } from "effect";

/** Taking a shoot from the camera to finished files in one go. Pure. */

/** What someone wants done. It is kept for the next shoot. */
export const FinishSchema = Schema.Struct({
  /** Leaves out spoiled photos, and all but the best of a pose. */
  keepsBest: Schema.Boolean,
  /** The id of the preset that all of them get, if any. */
  preset: Schema.NullOr(Schema.String),
  /** Makes the photos of a scene look alike. */
  matches: Schema.Boolean,
  crops: Schema.Boolean,
  exports: Schema.Boolean,
});
export type Finish = typeof FinishSchema.Type;

export const usualFinish: Finish = {
  ...{ keepsBest: true, preset: null, matches: true },
  ...{ crops: false, exports: false },
};

/** The parts of it, in the order they are done. */
export const FinishParts = ["check", "crop", "match", "export"] as const;
export type FinishPart = (typeof FinishParts)[number];

export const isIdle = (wanted: Finish): boolean =>
  !wanted.keepsBest &&
  wanted.preset === null &&
  !wanted.matches &&
  !wanted.crops &&
  !wanted.exports;

/** Photos that are to look alike, and the one that the others go by. */
export interface Series<T> {
  readonly lead: T;
  readonly others: readonly T[];
}

interface Shoot<T> {
  readonly sceneOf: (photo: T) => unknown;
  /** Whether they show the same place. Else, one says nothing of the other. */
  readonly areAlike: (photo: T, other: T) => boolean;
  readonly qualityOf: (photo: T) => number | undefined;
  readonly shown: T | null;
}

/**
 * Splits a scene by what it shows. Each part goes by the photo on screen, as
 * someone looks at that, or else by its best. One alone has nothing to go by.
 */
function partsOf<T>(
  scene: readonly T[],
  { areAlike, qualityOf, shown }: Omit<Shoot<T>, "sceneOf">,
): readonly Series<T>[] {
  const better = (a: T, b: T) =>
    (qualityOf(b) ?? -1) > (qualityOf(a) ?? -1) ? b : a;
  const parts: Series<T>[] = [];
  let left = scene;
  while (left.length > 1) {
    const lead = left.find((photo) => photo === shown) ?? left.reduce(better);
    const rest = left.filter((photo) => photo !== lead);
    const others = rest.filter((photo) => areAlike(lead, photo));
    if (others.length > 0) parts.push({ lead, others });
    left = rest.filter((photo) => !others.includes(photo));
  }
  return parts;
}

/** The photos of a shoot that are to look alike. */
export function seriesOf<T>(
  photos: readonly T[],
  { sceneOf, ...shoot }: Shoot<T>,
): readonly Series<T>[] {
  const scenes = new Map<unknown, T[]>();
  for (const photo of photos) {
    const scene = sceneOf(photo);
    scenes.set(scene, [...(scenes.get(scene) ?? []), photo]);
  }
  return [...scenes.values()].flatMap((scene) => partsOf(scene, shoot));
}
