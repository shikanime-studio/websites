import type { FileItem } from "../photos/fs";
import type { Findings, Kind, Sorted } from "./shoot";
import { Effect } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { family, keepAlive, make, runtime } from "effect/reactivity/Atom";
import { isPhoto } from "../photos/fs";
import { galleryFilesAtom } from "../photos/gallery-files-atom";
import { openPlaceAtom } from "../ui-atoms";
import { Kinds } from "./shoot";
import * as ShootJudge from "./shoot-judge";
import { loadFindings } from "./shoot-store";

/** What was found in the photos of the open place. */

type Known = ReadonlyMap<string, Findings>;

/** What was found on this page, or read from an earlier visit, by photo. */
export const knownAtom = keepAlive(make<Known>(new Map()));

export const shootAtom = make((get) => get(galleryFilesAtom).filter(isPhoto));

/** Reads what an earlier visit found. Mount it where that is needed. */
export const rememberShootAtom = make((get) =>
  Effect.gen(function* () {
    const shoot = get(shootAtom);
    const known = get.registry.get(knownAtom);
    const loaded = yield* Effect.forEach(
      shoot.filter(({ key }) => !known.has(key)),
      ({ key }) =>
        Effect.map(loadFindings(key), (findings) =>
          findings ? ([[key, findings]] as const) : [],
        ),
      { concurrency: 16 },
    );
    const found = loaded.flat();
    if (found.length === 0) return;
    get.registry.update(knownAtom, (now) => new Map([...found, ...now]));
  }).pipe(
    Effect.catch((error) =>
      Effect.logWarning("Could not read what was found in photos:", error),
    ),
  ),
);

/** Judges photos in a worker of its own. */
export const shootJudgeLayer = ShootJudge.layer(
  () =>
    new Worker(
      new URL("../../workers/shoot-judge.worker.ts", import.meta.url),
      {
        type: "module",
      },
    ),
);
const judgeRuntime = runtime(shootJudgeLayer);

/** Whether something was found in any photo of the shoot. */
export const isShootKnownAtom = make((get): boolean => {
  const known = get(knownAtom);
  return get(shootAtom).some(({ key }) => known.has(key));
});

/** The shoot by what was found in it, and which place it is of. */
export const sortingAtom = judgeRuntime.atom((get) => {
  const known = get(knownAtom);
  const files = get(shootAtom);
  const vfs = get(openPlaceAtom)?.vfs;
  if (!get(isShootKnownAtom)) return Effect.succeed(null);
  return ShootJudge.ShootJudge.pipe(
    Effect.flatMap((judge) =>
      judge.sort(files.map(({ key }) => known.get(key))),
    ),
    Effect.map((by) => ({ vfs, files, by })),
    Effect.tapError((error) =>
      Effect.logError("Could not sort the photos:", error),
    ),
  );
});

/**
 * The same, or nothing before anyone looked. While a change is sorted in, it is
 * as it was before, so that nothing jumps.
 */
export const sortedShootAtom = make(
  (
    get,
  ): { readonly files: readonly FileItem[]; readonly by: Sorted } | null => {
    const sorted = AsyncResult.getOrElse(get(sortingAtom), () => null);
    return sorted?.vfs === get(openPlaceAtom)?.vfs ? sorted : null;
  },
);

/** What was found in one photo, for wherever it is shown. */
export const findingsAtom = family((key: string) =>
  make((get) => get(knownAtom).get(key) ?? null),
);

/** What sorting the shoot says of one photo. */
export interface Verdict {
  readonly kinds: readonly Kind[];
  readonly quality: number;
}

/** The same by the keys of the photos, without those that were not checked. */
export const verdictsAtom = make((get): ReadonlyMap<string, Verdict> => {
  const sorted = get(sortedShootAtom);
  const verdicts = new Map<string, Verdict>();
  if (!sorted) return verdicts;
  const { files, by } = sorted;
  const kindsAt = files.map((): Kind[] => []);
  for (const kind of Kinds) {
    for (const index of by[kind]) kindsAt[index]!.push(kind);
  }
  files.forEach(({ key }, index) => {
    const quality = by.quality[index];
    if (quality !== undefined)
      verdicts.set(key, { kinds: kindsAt[index]!, quality });
  });
  return verdicts;
});
