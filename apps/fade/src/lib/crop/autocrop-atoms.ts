import type { CropParams } from "@shikanime-studio/images";
import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PhotoEdits } from "../edits/edits";
import type { ExportProgress } from "../export/export-each";
import type { FileItem } from "../photos/fs";
import type { Autocrop, AutocropChoice } from "./autocrop";
import { Effect, Result } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { getResult, mount } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { run } from "../edits/edit-commands";
import { editsRuntime } from "../edits/edit-session";
import { systemStamp } from "../edits/edits";
import { partIn } from "../edits/photo-parts";
import { changeAll, settleEdits } from "../edits/together-atoms";
import { editsOfPhoto } from "../export/draw-photo";
import { foundPeopleAtom } from "../people/people-atoms";
import { chosenFilesAtom, isPhoto } from "../photos/chosen-atoms";
import { editsKeyOf } from "../photos/fs";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { loadedPhotoAtom } from "../photos/loaded-photo-atom";
import { pictureOf } from "../retouch/picture";
import { settingActionAtom, settingsAtom } from "../settings";
import { shootJudgeLayer } from "../shoot/findings-atoms";
import { ShootJudge } from "../shoot/shoot-judge";
import { autocropOf, usualAutocrop, withoutPeople } from "./autocrop";
import { cropOf } from "./crop";
import { aspectAtom } from "./crop-atoms";

const limits = PAGE_POLICY.autocrop;

/** How someone wants their photos cropped. It is kept for the next shoot. */
export const wantedCropAtom = writable(
  (get): AutocropChoice => get(settingsAtom).autocrop ?? usualAutocrop,
  (ctx, value: AutocropChoice) =>
    ctx.set(settingActionAtom, { _tag: "set", id: "autocrop", value }),
);

/** The photos that are chosen, or only the one on screen. */
export const autocropTargetsAtom = make((get): readonly FileItem[] => {
  const shown = get(selectedItemAtom);
  const chosen = get(chosenFilesAtom);
  const files = chosen.length > 1 || !shown ? chosen : [shown];
  return files.filter(isPhoto);
});

export const autocropProgressAtom = keepAlive(
  make<ExportProgress | null>(null),
);

/** Looks at a photo as it was taken, and says how to crop it. */
const lookAt = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  wanted: Autocrop,
) {
  const loaded = loadedPhotoAtom(item);
  yield* mount(registry, loaded);
  const { photo } = yield* getResult(registry, loaded);
  const people = yield* getResult(registry, foundPeopleAtom(item));
  const { bitmap } = yield* photo.render({
    overlays: [],
    options: { longEdge: PAGE_POLICY.edge.lines, plugins: [] },
  });
  const picture = withoutPeople(pictureOf(bitmap), people);
  bitmap.close();
  const judge = yield* ShootJudge;
  const tilt = yield* judge.tilt(picture, limits);
  const key = yield* editsKeyOf(item);
  const edits = yield* editsOfPhoto(registry, key);
  const before = cropOf({ crop: partIn(edits?.draft ?? [], "crop") ?? {} });
  const found = { photo, people, tilt };
  return [key, autocropOf(before, found, wanted, limits)] as const;
}, Effect.scoped);

/** What is found for several photos, and which of them it was found for. */
export interface FoundFor<A> {
  /** By the key that their edits are kept under. */
  readonly found: ReadonlyMap<string, A>;
  readonly items: readonly FileItem[];
}

/** Finds the crop of each of these photos, and changes none. */
export const findCrops = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  items: readonly FileItem[],
  onProgress: (progress: ExportProgress) => void,
) {
  const wanted = {
    ...registry.get(wantedCropAtom),
    shape: registry.get(aspectAtom),
  };
  const found = new Map<string, CropParams>();
  const done: FileItem[] = [];
  for (const [index, item] of items.entries()) {
    onProgress({ at: index + 1, of: items.length });
    yield* lookAt(registry, item, wanted).pipe(
      Effect.tap(([key, crop]) =>
        Effect.sync(() => {
          found.set(key, crop);
          done.push(item);
        }),
      ),
      Effect.catch((error) =>
        Effect.logError("Could not crop a photo:", error),
      ),
    );
  }
  return { found, items: done } satisfies FoundFor<CropParams>;
}, Effect.provide(shootJudgeLayer));

/** Crops a photo as it was found. */
export const cropTo =
  (patch: CropParams) =>
  (edits: PhotoEdits): PhotoEdits =>
    Result.getOrElse(
      run(edits, { _tag: "crop", patch }, systemStamp),
      () => edits,
    );

/**
 * Crops the chosen photos, each by what is in it, as one change. Nothing changes
 * when it is stopped before the last.
 */
export const autocropAtom = keepAlive(
  editsRuntime.fn(
    Effect.fnUntraced(
      function* (_: void, { registry }: FnContext) {
        const items = registry.get(autocropTargetsAtom);
        yield* settleEdits(registry);
        const crops = yield* findCrops(registry, items, (progress) =>
          registry.set(autocropProgressAtom, progress),
        );
        const { failed } = yield* changeAll(
          crops.items,
          (edits, key) => {
            const patch = crops.found.get(key);
            return patch ? cropTo(patch)(edits) : edits;
          },
          registry,
        );
        const cropped = crops.items.length - failed;
        return { cropped, failed: items.length - cropped };
      },
      (effect, _, { registry }) =>
        Effect.ensuring(
          effect,
          Effect.sync(() => registry.set(autocropProgressAtom, null)),
        ),
    ),
  ),
);
