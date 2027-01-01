import type {
  CropParams,
  FoundPeople,
  Overlay,
} from "@shikanime-studio/images";
import type { OpenPhoto } from "@shikanime-studio/images/worker";
import type { FnContext } from "effect/reactivity/Atom";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { Graph } from "../edits/edit-graph";
import type { PhotoEdits } from "../edits/edits";
import type { ExportProgress } from "../export/export-each";
import type { FileItem } from "../photos/fs";
import type { AutocropChoice, Found } from "./autocrop";
import type { Aspect } from "./crop";
import type { Closeness } from "./frame-people";
import { lens } from "@shikanime-studio/images";
import { Data, Effect, Result, Semaphore } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { getResult, mount } from "effect/reactivity/AtomRegistry";
import { PAGE_POLICY } from "../config";
import { run } from "../edits/edit-commands";
import { editsRuntime } from "../edits/edit-session";
import { GlobalLayerId, systemStamp } from "../edits/edits";
import { partIn } from "../edits/photo-parts";
import { changeAll, settleEdits } from "../edits/together-atoms";
import { editsOfPhoto } from "../export/draw-photo";
import { foundPeopleAtom } from "../people/people-atoms";
import { targetFilesAtom } from "../photos/chosen-atoms";
import { editsKeyOf } from "../photos/fs";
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
import { correctionIn, lensOverlay } from "./corrected";
import { cropOf } from "./crop";

const limits = PAGE_POLICY.autocrop;

/** How someone wants their photos cropped. It is kept for the next shoot. */
export const wantedCropAtom = writable(
  (get): AutocropChoice => get(settingsAtom).autocrop ?? usualAutocrop,
  (ctx, value: AutocropChoice) =>
    ctx.set(settingActionAtom, { _tag: "set", id: "autocrop", value }),
);

export const autocropProgressAtom = keepAlive(
  make<ExportProgress | null>(null),
);

/**
 * What is to be found for a photo: its people, its shape, what is level, or the
 * walls in it that lean in.
 */
export type Finding = Data.TaggedEnum<{
  Frame: { readonly close: Closeness; readonly shape: Aspect };
  Shape: { readonly shape: Aspect };
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Level: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Walls: {};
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
  Walls: () => true,
});

/** What its lines say of a photo as its lens is corrected, without its people. */
const linesIn = Effect.fnUntraced(function* (
  photo: OpenPhoto,
  people: FoundPeople | null,
  corrected: Overlay,
) {
  const { bitmap } = yield* photo.render({
    overlays: [corrected],
    options: { longEdge: PAGE_POLICY.edge.lines, plugins: [lens.id] },
  });
  const picture = withoutPeople(pictureOf(bitmap), people);
  bitmap.close();
  return picture;
}, Effect.scoped);

/** What a photo is to have. Nothing, where no lines tell how walls lean. */
interface Framing {
  readonly crop: CropParams;
  /** Where the slider for walls that lean in has to be. */
  readonly vertical?: number;
}

/** What makes a photo level, and its walls upright if that is asked for. */
const framingByLines = Effect.fnUntraced(function* (
  found: Omit<Found, "photo"> & { readonly photo: OpenPhoto },
  graph: Graph,
  before: CropParams,
  finding: Finding,
) {
  const { photo, people } = found;
  const judge = yield* ShootJudge;
  if (finding._tag === "Level") {
    const picture = yield* linesIn(photo, people, lensOverlay(graph));
    const tilt = yield* judge.tilt(picture, limits);
    return { crop: levelCropOf(before, { ...found, tilt }, limits) };
  }
  const leaning = lensOverlay(graph, { vertical: 0 });
  const picture = yield* linesIn(photo, people, leaning);
  const walls = yield* judge.walls(picture, limits);
  if (!walls) return null;
  const { vertical, tilt } = walls;
  const corrected = correctionIn(graph, photo, { vertical });
  const level = { ...found, tilt };
  return { vertical, crop: levelCropOf(before, level, limits, corrected) };
});

/** What a photo is to have, with the key of its edits. */
const findFraming = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  item: FileItem,
  finding: Finding,
) {
  const key = yield* editsKeyOf(item);
  const graph = (yield* editsOfPhoto(registry, key))?.draft ?? [];
  const before = cropOf({ crop: partIn(graph, "crop") ?? {} });
  const loaded = loadedPhotoAtom(item);
  yield* mount(registry, loaded);
  const { photo } = yield* getResult(registry, loaded);
  if (finding._tag === "Shape") {
    return [key, { crop: reshaped(before, photo, finding.shape) }] as const;
  }
  const people = needsPeople(finding)
    ? yield* getResult(registry, foundPeopleAtom(item))
    : null;
  if (needsPeople(finding)) {
    registry.update(knownPeopleAtom, (known) =>
      new Map(known).set(item.key, people),
    );
  }
  const corrected = correctionIn(graph, photo);
  const found = { photo, people, lens: corrected, tilt: null };
  if (finding._tag === "Frame") {
    const wanted = { ...finding, straightens: false };
    return [key, { crop: autocropOf(before, found, wanted, limits) }] as const;
  }
  return [key, yield* framingByLines(found, graph, before, finding)] as const;
}, Effect.scoped);

/** What was found, by the key of each photo's edits. */
const findFramings = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  items: readonly FileItem[],
  finding: Finding,
) {
  const framings = new Map<string, Framing>();
  const found: FileItem[] = [];
  let unclear = 0;
  for (const [index, item] of items.entries()) {
    registry.set(autocropProgressAtom, { at: index + 1, of: items.length });
    yield* findFraming(registry, item, finding).pipe(
      Effect.tap(([key, framing]) =>
        Effect.sync(() => {
          if (!framing) {
            unclear++;
            return;
          }
          framings.set(key, framing);
          found.push(item);
        }),
      ),
      Effect.catch((error) =>
        Effect.logError("Could not crop a photo:", error),
      ),
    );
  }
  return { framings, found, unclear };
});

/** As one change, or as nothing when any of it is refused. */
function withFraming(
  edits: PhotoEdits,
  framing: Framing | undefined,
): PhotoEdits {
  if (!framing) return edits;
  const { crop: patch, vertical } = framing;
  const cropped = run(edits, { _tag: "crop", patch }, systemStamp);
  const upright =
    vertical === undefined
      ? cropped
      : Result.flatMap(cropped, (level) =>
          run(
            level,
            {
              ...({ _tag: "adjust", layer: GlobalLayerId } as const),
              ...{ module: lens.id, param: "vertical", value: vertical },
            },
            systemStamp,
          ),
        );
  return Result.getOrElse(upright, () => edits);
}

const cropAll = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  items: readonly FileItem[],
  finding: Finding,
) {
  registry.set(lastFindingAtom, finding);
  yield* settleEdits(registry);
  const { framings, found, unclear } = yield* findFramings(
    registry,
    items,
    finding,
  );
  const { failed } = yield* changeAll(
    found,
    (edits, key) => withFraming(edits, framings.get(key)),
    registry,
  );
  const cropped = found.length - failed;
  return { cropped, unclear, failed: items.length - unclear - cropped };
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
      cropAll(registry, registry.get(targetFilesAtom), finding).pipe(
        Effect.ensuring(
          Effect.sync(() => registry.set(autocropProgressAtom, null)),
        ),
        Semaphore.withPermit(oneAtATime),
        Effect.provide(shootJudgeLayer),
      ),
    { concurrent: true },
  ),
);
