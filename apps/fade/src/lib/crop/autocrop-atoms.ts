import type { CropParams, FoundPeople } from "@shikanime-studio/images";
import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PhotoEdits } from "../edits/edits";
import type { ExportProgress } from "../export/export-each";
import type { FileItem } from "../photos/fs";
import type { AutocropChoice } from "./autocrop";
import type { Aspect } from "./crop";
import type { Closeness } from "./frame-people";
import { Data, Effect, Result, Semaphore } from "effect";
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
import {
  autocropOf,
  levelCropOf,
  reshaped,
  usualAutocrop,
  withoutPeople,
} from "./autocrop";
import { cropOf } from "./crop";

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

/** What is to be found for a photo: its people, its shape, or what is level. */
export type Finding = Data.TaggedEnum<{
  Frame: { readonly close: Closeness; readonly shape: Aspect };
  Shape: { readonly shape: Aspect };
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Level: {};
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Finding = Data.taggedEnum<Finding>();

/** What was looked for last. */
export const lastFindingAtom = keepAlive(make<Finding | null>(null));

/** Who was found in the photos that were cropped since the page was opened. */
export const knownPeopleAtom = keepAlive(
  make<ReadonlyMap<string, FoundPeople | null>>(new Map()),
);

/** A whole photo is what it is, whoever is in it. */
const needsPeople = Finding.$match({
  Frame: ({ close, shape }) => close !== "all" || shape !== "Free",
  Shape: () => false,
  Level: () => true,
});

/** The people in a photo, and how it leans, as it was taken. */
const lookAt = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  finding: Finding,
) {
  const loaded = loadedPhotoAtom(item);
  yield* mount(registry, loaded);
  const { photo } = yield* getResult(registry, loaded);
  if (!needsPeople(finding)) return { photo, people: null, tilt: null };
  const people = yield* getResult(registry, foundPeopleAtom(item));
  if (finding._tag === "Frame") return { photo, people, tilt: null };
  const { bitmap } = yield* photo.render({
    overlays: [],
    options: { longEdge: PAGE_POLICY.edge.lines, plugins: [] },
  });
  const picture = withoutPeople(pictureOf(bitmap), people);
  bitmap.close();
  const judge = yield* ShootJudge;
  return { photo, people, tilt: yield* judge.tilt(picture, limits) };
}, Effect.scoped);

/** The crop that a photo is to have, with the key of its edits. */
const findCrop = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  finding: Finding,
) {
  const found = yield* lookAt(registry, item, finding);
  const key = yield* editsKeyOf(item);
  const edits = yield* editsOfPhoto(registry, key);
  const before = cropOf({ crop: partIn(edits?.draft ?? [], "crop") ?? {} });
  if (needsPeople(finding)) {
    registry.update(knownPeopleAtom, (known) =>
      new Map(known).set(item.key, found.people),
    );
  }
  const crop = Finding.$match(finding, {
    Frame: (wanted) =>
      autocropOf(before, found, { ...wanted, straightens: false }, limits),
    Shape: ({ shape }) => reshaped(before, found.photo, shape),
    Level: () => levelCropOf(before, found, limits),
  });
  return [key, crop] as const;
});

/** The crops that were found, by the key of each photo's edits. */
const findCrops = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  items: readonly FileItem[],
  finding: Finding,
) {
  const crops = new Map<string, CropParams>();
  const found: FileItem[] = [];
  for (const [index, item] of items.entries()) {
    registry.set(autocropProgressAtom, { at: index + 1, of: items.length });
    yield* findCrop(registry, item, finding).pipe(
      Effect.tap(([key, crop]) =>
        Effect.sync(() => {
          crops.set(key, crop);
          found.push(item);
        }),
      ),
      Effect.catch((error) =>
        Effect.logError("Could not crop a photo:", error),
      ),
    );
  }
  return { crops, found };
});

const withCrop = (edits: PhotoEdits, patch: CropParams | undefined) =>
  patch
    ? Result.getOrElse(
        run(edits, { _tag: "crop", patch }, systemStamp),
        () => edits,
      )
    : edits;

const cropAll = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  items: readonly FileItem[],
  finding: Finding,
) {
  registry.set(lastFindingAtom, finding);
  yield* settleEdits(registry);
  const { crops, found } = yield* findCrops(registry, items, finding);
  const { failed } = yield* changeAll(
    found,
    (edits, key) => withCrop(edits, crops.get(key)),
    registry,
  );
  const cropped = found.length - failed;
  return { cropped, failed: items.length - cropped };
});

/** One at a time, as each starts from what the one before it left. */
const oneAtATime = Semaphore.makeUnsafe(1);

/**
 * Crops or levels the chosen photos, each by what is in it, as one change.
 * Nothing changes when it is stopped before the last.
 */
export const autocropAtom = keepAlive(
  editsRuntime.fn(
    (finding: Finding, { registry }: FnContext) =>
      cropAll(registry, registry.get(autocropTargetsAtom), finding).pipe(
        Effect.ensuring(
          Effect.sync(() => registry.set(autocropProgressAtom, null)),
        ),
        Semaphore.withPermit(oneAtATime),
        Effect.provide(shootJudgeLayer),
      ),
    { concurrent: true },
  ),
);
