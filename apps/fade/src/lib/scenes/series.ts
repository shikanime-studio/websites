/** Which photos of several scenes are to look like which. Pure. */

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
