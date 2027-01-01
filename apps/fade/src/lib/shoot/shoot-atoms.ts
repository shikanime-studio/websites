import type { FnContext, Type } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { ExportProgress } from "../export/export-each";
import type { FileItem } from "../photos/fs";
import type { Findings, Kind } from "./shoot";
import { PhotoReader } from "@shikanime-studio/images/reader";
import { PeopleError } from "@shikanime-studio/people";
import { Effect, Layer } from "effect";
import { keepAlive, make, runtime, writable } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { chooseFilesAtom } from "../photos/chosen-atoms";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { photoReaderLayer } from "../photos/photo-engine";
import { peopleFinderAtom } from "../plugins/plugin-atoms";
import { openPlaceAtom } from "../ui-atoms";
import {
  findingsAtom,
  knownAtom,
  shootAtom,
  shootJudgeLayer,
  sortedShootAtom,
} from "./findings-atoms";
import { ShootJudge } from "./shoot-judge";
import { saveFindings } from "./shoot-store";

/** Whether someone looked for people in it, if there is something that can. */
const isChecked = (findings: Findings | undefined, canFind: boolean) =>
  findings !== undefined && (findings.eyes !== null || !canFind);

/** The photos that were not looked at, or not for closed eyes. */
export const uncheckedAtom = make((get): readonly FileItem[] => {
  const known = get(knownAtom);
  const canFind = get(peopleFinderAtom) !== null;
  return get(shootAtom).filter(
    ({ key }) => !isChecked(known.get(key), canFind),
  );
});

export const checkProgressAtom = keepAlive(make<ExportProgress | null>(null));

type Finder = NonNullable<Type<typeof peopleFinderAtom>>;

/** What a check says once it is over. */
export interface Checked {
  readonly checked: number;
  /** Photos that could not be read. */
  readonly failed: number;
  /** Whether eyes were left out because the models could not be loaded. */
  readonly lacksModel: boolean;
}

/** Looks at one photo, as its camera shows it: that is much faster than raw. */
const checkPhoto = Effect.fnUntraced(function* (
  { read, mimeType }: FileItem,
  finder: Finder | null,
) {
  const file = yield* read;
  const reader = yield* PhotoReader;
  const picture = yield* reader.thumbnail(
    { file, mimeType },
    PAGE_POLICY.edge.check,
  );
  const looked = finder
    ? yield* Effect.tryPromise(() => createImageBitmap(picture)).pipe(
        Effect.flatMap(finder.find),
        Effect.map((people) => ({ people, lacksModel: false })),
        Effect.catch((error) => {
          const lacksModel = error instanceof PeopleError.ModelUnavailable;
          // Trying the same photo again would only fail again.
          const people = lacksModel ? null : { outlines: [] };
          return Effect.as(Effect.logWarning("Could not find people:", error), {
            people,
            lacksModel,
          });
        }),
      )
    : { people: null, lacksModel: false };
  const judge = yield* ShootJudge;
  const outlines = looked.people?.outlines ?? null;
  const findings = yield* judge.look({ picture, file, outlines });
  return { findings, lacksModel: looked.lacksModel };
});

/** What checking takes. */
export const checkLayer = Layer.merge(photoReaderLayer, shootJudgeLayer);

/** Whether a photo was looked at, for all that can be found now. */
const isUnchecked = (registry: AtomRegistry) => {
  const known = registry.get(knownAtom);
  const canFind = registry.get(peopleFinderAtom) !== null;
  return ({ key }: FileItem) => !isChecked(known.get(key), canFind);
};

/**
 * Looks at those of these photos that were not, one after the other. Those it is
 * done with are kept when it is stopped, and also when another place is opened.
 */
export const checkPhotos = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  photos: readonly FileItem[],
  onProgress: (progress: ExportProgress) => void,
) {
  const place = registry.get(openPlaceAtom);
  const items = photos.filter(isUnchecked(registry));
  const found = new Map<string, Findings>();
  const result = { checked: 0, failed: 0, lacksModel: false };
  yield* Effect.gen(function* () {
    for (const [index, item] of items.entries()) {
      if (registry.get(openPlaceAtom)?.vfs !== place?.vfs) break;
      onProgress({ at: index + 1, of: items.length });
      // Without its model it would try to load it again for each photo.
      const finder = result.lacksModel ? null : registry.get(peopleFinderAtom);
      const checked = yield* checkPhoto(item, finder).pipe(
        Effect.catch((error) =>
          Effect.as(Effect.logError("Could not check a photo:", error), null),
        ),
      );
      if (!checked) {
        result.failed++;
        continue;
      }
      result.checked++;
      result.lacksModel ||= checked.lacksModel;
      found.set(item.key, checked.findings);
      yield* Effect.ignore(saveFindings(item.key, checked.findings), {
        log: true,
      });
    }
  }).pipe(
    Effect.ensuring(
      Effect.sync(() =>
        registry.update(knownAtom, (known) => new Map([...known, ...found])),
      ),
    ),
  );
  return result satisfies Checked;
});

/**
 * Looks at the photos that were not, one after the other. Those it is done with
 * are kept when it is stopped, and also when another place is opened.
 */
export const checkShootAtom = keepAlive(
  runtime(checkLayer).fn((_: void, { registry }: FnContext) =>
    checkPhotos(registry, registry.get(shootAtom), (progress) =>
      registry.set(checkProgressAtom, progress),
    ).pipe(
      Effect.ensuring(Effect.sync(() => registry.set(checkProgressAtom, null))),
    ),
  ),
);

/** Which photo is on screen, among those that are sorted. */
export const shownFindingsAtom = make((get) => {
  const item = get(selectedItemAtom);
  const sorted = get(sortedShootAtom);
  const findings = item && get(findingsAtom(item.key));
  if (!findings || !sorted) return null;
  const index = sorted.files.findIndex(({ key }) => key === item.key);
  const set = sorted.by.sets.find((places) => places.includes(index)) ?? [];
  return {
    ...{ findings, others: Math.max(0, set.length - 1) },
    quality: sorted.by.quality[index],
  };
});

/** Chooses all photos of a kind. */
export const chooseKindAtom = writable(
  () => null,
  (ctx, kind: Kind) => {
    const sorted = ctx.get(sortedShootAtom);
    if (!sorted) return;
    const { files, by } = sorted;
    ctx.set(
      chooseFilesAtom,
      by[kind].map((index) => files[index]!),
    );
  },
);
