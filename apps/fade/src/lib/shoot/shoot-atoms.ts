import type { FnContext, Type } from "effect/reactivity/Atom";
import type { ExportProgress } from "../export/export-each";
import type { FileItem } from "../photos/fs";
import type { Findings, Kind, Sorted } from "./shoot";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { PeopleError } from "@shikanime-studio/people";
import { Effect } from "effect";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { chooseFilesAtom, isPhoto } from "../photos/chosen-atoms";
import { galleryFilesAtom, selectedItemAtom } from "../photos/gallery-atoms";
import { engineRuntime } from "../photos/photo-engine";
import { peopleFinderAtom } from "../plugins/plugin-atoms";
import { pictureOf } from "../retouch/picture";
import { openPlaceAtom } from "../ui-atoms";
import { findingsOf } from "./findings";
import { sortShoot } from "./shoot";
import { loadFindings, saveFindings } from "./shoot-store";

/** Enough to see whether eyes in a group are open. */
const CheckLongEdge = 2048;

type Known = ReadonlyMap<string, Findings>;

/** What was found on this page, or read from an earlier visit, by photo. */
const knownAtom = keepAlive(make<Known>(new Map()));

const shootAtom = make((get) => get(galleryFilesAtom).filter(isPhoto));

/** Reads what an earlier visit found. Mount it where that is shown. */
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
  const engine = yield* PhotoEngine;
  const blob = yield* engine.thumbnail({ file, mimeType }, CheckLongEdge);
  const bitmap = yield* Effect.tryPromise(() => createImageBitmap(blob));
  const picture = pictureOf(bitmap);
  const looked = finder
    ? yield* finder.find(bitmap).pipe(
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
  if (!finder) bitmap.close();
  return {
    findings: findingsOf(picture, looked.people),
    lacksModel: looked.lacksModel,
  };
});

/**
 * Looks at the photos that were not, one after the other. Those it is done with
 * are kept when it is stopped, and also when another place is opened.
 */
export const checkShootAtom = keepAlive(
  engineRuntime.fn(
    Effect.fnUntraced(function* (_: void, get: FnContext) {
      const { registry } = get;
      const place = registry.get(openPlaceAtom);
      const items = registry.get(uncheckedAtom);
      const found = new Map<string, Findings>();
      const result = { checked: 0, failed: 0, lacksModel: false };
      yield* Effect.gen(function* () {
        for (const [index, item] of items.entries()) {
          if (registry.get(openPlaceAtom)?.vfs !== place?.vfs) break;
          registry.set(checkProgressAtom, { at: index + 1, of: items.length });
          // Without its model it would try to load it again for each photo.
          const finder = result.lacksModel
            ? null
            : registry.get(peopleFinderAtom);
          const checked = yield* checkPhoto(item, finder).pipe(
            Effect.catch((error) =>
              Effect.as(
                Effect.logError("Could not check a photo:", error),
                null,
              ),
            ),
          );
          if (!checked) {
            result.failed++;
            continue;
          }
          result.checked++;
          result.lacksModel ||= checked.lacksModel;
          found.set(item.key, checked.findings);
          yield* Effect.ignore(saveFindings(item.key, checked.findings));
        }
      }).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            registry.update(
              knownAtom,
              (known) => new Map([...known, ...found]),
            );
            registry.set(checkProgressAtom, null);
          }),
        ),
      );
      return result satisfies Checked;
    }),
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

/** Which photo is on screen, among those that are sorted. */
export const shownFindingsAtom = make((get) => {
  const item = get(selectedItemAtom);
  const sorted = get(sortedShootAtom);
  const findings = item && get(findingsAtom(item.key));
  if (!findings || !sorted) return null;
  const index = sorted.files.findIndex(({ key }) => key === item.key);
  const set = sorted.by.sets.find((places) => places.includes(index)) ?? [];
  return { findings, others: Math.max(0, set.length - 1) };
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
