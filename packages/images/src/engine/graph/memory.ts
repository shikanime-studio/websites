/**
 * Pictures of the steps of a graph, kept from one drawing to the next. While a
 * slider is dragged, all that comes before it stays the same, and is not drawn
 * again.
 *
 * A picture goes by what it is made of: the name of the one that it starts from
 * and what is done to that. Two that have one name are the same picture, so
 * nothing has to say what a change made old. Names say nothing about the place
 * of a step in the graph, which may change without it.
 */

/** What a picture is made of. Only equal ones are the same number. */
export type PictureName = number;

/** How many letters the names of a generation are made of, at most. */
const LettersKept = 8_000_000;

/** Gives the same number for the same words, unless they were long ago. */
export function createNames(most = LettersKept) {
  let next: PictureName = 0;
  let letters = 0;
  let young = new Map<string, PictureName>();
  let old = new Map<string, PictureName>();
  return (words: string): PictureName => {
    const known = young.get(words);
    if (known !== undefined) return known;
    if (letters > most) {
      old = young;
      young = new Map();
      letters = 0;
    }
    // Never a number again that was another picture.
    const name = old.get(words) ?? next++;
    young.set(words, name);
    letters += words.length;
    return name;
  };
}

/** Tells apart what can't be written down, such as a texture. */
export function createIdentities() {
  const known = new WeakMap<object, number>();
  let next = 0;
  return (one: object): number => {
    const id = known.get(one) ?? next++;
    known.set(one, id);
    return id;
  };
}

/** How much may be kept between two drawings. */
export interface MemoryLimits {
  readonly bytes: number;
  /** Pictures of more than `smallBytes`, and those of at most that. */
  readonly large: number;
  readonly small: number;
  readonly smallBytes: number;
}

export interface Memory<P> {
  /** The name of what comes of a picture, or of a photo with `null`. */
  readonly name: (from: PictureName | null, made: string) => PictureName;
  /** Whether one of the last drawings went through this too. */
  readonly isSteady: (name: PictureName) => boolean;
  readonly recall: (name: PictureName) => P | undefined;
  /** From now on nobody may draw on this, or take it back. */
  readonly keep: (name: PictureName, picture: P) => void;
  readonly holds: (picture: P) => boolean;
}

/** For what is drawn once. */
export const noMemory = <P>(): Memory<P> => ({
  name: () => 0,
  isSteady: () => false,
  recall: () => undefined,
  keep: () => undefined,
  holds: () => false,
});

/** The photo, what is in view of it, and small pictures are drawn in turns. */
const DrawingsKnown = 8;

/** The names that the last drawings went through. */
function createSteadiness() {
  let current = new Set<PictureName>();
  let before: Array<ReadonlySet<PictureName>> = [];
  return {
    begin() {
      before = [current, ...before].slice(0, DrawingsKnown);
      current = new Set();
    },
    add: (name: PictureName) => current.add(name),
    isSteady: (name: PictureName) => before.some((names) => names.has(name)),
  };
}

/** Pictures by name, each with the photo that it is of. */
function createShelf<P>(drop: (picture: P) => void) {
  /** The last one used goes last. */
  const kept = new Map<PictureName, { picture: P; photo: object | null }>();
  const holds = (picture: P) =>
    [...kept.values()].some((one) => one.picture === picture);
  const forgetOne = (name: PictureName) => {
    const one = kept.get(name);
    kept.delete(name);
    // It may have two names, and is kept for the other one.
    if (one && !holds(one.picture)) drop(one.picture);
  };
  return {
    kept,
    holds,
    forgetOne,
    recall(name: PictureName): P | undefined {
      const one = kept.get(name);
      if (!one) return undefined;
      kept.delete(name);
      kept.set(name, one);
      return one.picture;
    },
    keep(name: PictureName, picture: P, photo: object | null) {
      if (kept.get(name)?.picture === picture) return;
      forgetOne(name);
      kept.set(name, { picture, photo });
    },
  };
}

/** Lets go of what was not used for longest, until the rest is within limits. */
function trim<P>(
  { kept, forgetOne }: ReturnType<typeof createShelf<P>>,
  limits: MemoryLimits,
  bytesOf: (picture: P) => number,
) {
  let bytes = 0;
  const counts = { small: 0, large: 0 };
  const counted = new Set<P>();
  for (const [name, { picture }] of [...kept].reverse()) {
    if (counted.has(picture)) continue;
    const size = bytesOf(picture);
    const kind = size <= limits.smallBytes ? "small" : "large";
    if (counts[kind] === limits[kind] || bytes + size > limits.bytes) {
      forgetOne(name);
      continue;
    }
    counted.add(picture);
    counts[kind]++;
    bytes += size;
  }
}

export function createMemory<P>({
  limits,
  bytesOf,
  drop,
}: {
  readonly limits: MemoryLimits;
  readonly bytesOf: (picture: P) => number;
  readonly drop: (picture: P) => void;
}) {
  const nameOf = createNames();
  const steadiness = createSteadiness();
  const shelf = createShelf(drop);
  let photo: object | null = null;
  return {
    /** Comes before every drawing. */
    begin(of: object) {
      photo = of;
      steadiness.begin();
    },
    name(from: PictureName | null, made: string): PictureName {
      const name = nameOf(`${from ?? ""} ${made}`);
      steadiness.add(name);
      return name;
    },
    isSteady: steadiness.isSteady,
    recall: shelf.recall,
    keep: (name: PictureName, picture: P) => shelf.keep(name, picture, photo),
    holds: shelf.holds,
    /** Comes after every drawing, once nothing reads its pictures. */
    settle: () => trim(shelf, limits, bytesOf),
    /** Without a photo, everything. Says whether there was anything. */
    forget(of?: object): boolean {
      const gone = [...shelf.kept].filter(([, one]) => !of || one.photo === of);
      gone.forEach(([name]) => shelf.forgetOne(name));
      return gone.length > 0;
    },
  };
}
