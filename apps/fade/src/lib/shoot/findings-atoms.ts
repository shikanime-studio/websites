import type { FileItem } from "../photos/fs";
import type { Findings, Kind, Sorted } from "./shoot";
import { Effect } from "effect";
import { family, keepAlive, make } from "effect/reactivity/Atom";
import { isPhoto } from "../photos/fs";
import { galleryFilesAtom } from "../photos/gallery-files-atom";
import { Kinds, sortShoot } from "./shoot";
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

/** The shoot by what was found in it, or nothing before anyone looked. */
export const sortedShootAtom = make(
  (
    get,
  ): { readonly files: readonly FileItem[]; readonly by: Sorted } | null => {
    const known = get(knownAtom);
    const files = get(shootAtom);
    const findings = files.map(({ key }) => known.get(key));
    return findings.some((one) => one !== undefined)
      ? { files, by: sortShoot(findings) }
      : null;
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
