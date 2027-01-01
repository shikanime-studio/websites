import type { FnContext } from "effect/reactivity/Atom";
import type { Layer } from "../edits/edit-graph";
import type { BrushMask } from "../masks/brush";
import type { Region } from "./region";
import { Model, PictureModel } from "@shikanime-studio/harness";
import { aiFill } from "@shikanime-studio/images";
import { Effect, Stream } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { family, keepAlive, make } from "effect/reactivity/Atom";
import { getResult, toStream } from "effect/reactivity/AtomRegistry";
import { openAccess } from "../ask/access-store";
import { accountAtom } from "../ask/accounts";
import { keptPictureAtom } from "../backdrops/picture-atoms";
import { keepPicture } from "../backdrops/pictures-store";
import { PAGE_POLICY } from "../config";
import { layersIn } from "../edits/edit-graph";
import { globalLayer, hasOtherPicture, isFilled } from "../edits/edits";
import {
  activeEditsAtom,
  editActionAtom,
  editedLayerAtom,
} from "../edits/edits-atoms";
import { partIn } from "../edits/photo-parts";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { openPhotoAtom } from "../photos/photo-atoms";
import { engineRuntime } from "../photos/photo-engine";
import { keepStorage } from "../projects/place";
import { settingsAtom } from "../settings";
import { fitted, picturesFor } from "./pictures";
import { promptFor } from "./prompt";
import { paintedArea, regionFor, viewOf } from "./region";

/**
 * Filling what was painted with what a model makes. The photo is sent from here
 * to the provider where the person signed in, and only once they press for it.
 */

const provider = "openrouter";

/** Opened for each ask, and not kept in between. */
const accessFor = Effect.fnUntraced(function* (get: FnContext) {
  const account = get(accountAtom(provider));
  if (!account) {
    return yield* new Model.ModelFailed({
      ...{ reason: "refused", message: "Nobody is signed in" },
    });
  }
  return yield* openAccess(account.access);
});

/** The models that can fill a part, once one is signed in. */
export const fillModelsAtom = make((get) => {
  const account = get(accountAtom(provider));
  return account
    ? Effect.flatMap(openAccess(account.access), PictureModel.models)
    : Effect.never;
}).pipe(keepAlive);

/** The one that was chosen, or else the first of those to begin with. */
export const fillModelAtom = make((get): PictureModel.PictureChoice | null => {
  const models = AsyncResult.getOrElse(get(fillModelsAtom), () => []);
  const { fillModel } = get(settingsAtom);
  const wanted = [fillModel, ...PAGE_POLICY.fill.models];
  return (
    wanted
      .map((id) => models.find((model) => model.id === id))
      .find((model) => model !== undefined) ??
    models[0] ??
    null
  );
});

/** About how many dollars one fill takes, or null where nobody can say. */
export const fillPriceAtom = family((model: string) =>
  make((get) => {
    const account = get(accountAtom(provider));
    if (!account) return Effect.succeed(null);
    const { longEdge, size } = PAGE_POLICY.fill;
    return Effect.flatMap(openAccess(account.access), (access) =>
      PictureModel.priceOf(access, model, {
        // The photo and the mask.
        ...{ pictures: 2, size },
        megapixels: longEdge ** 2 / 1e6,
      }),
    ).pipe(Effect.orElseSucceed(() => null));
  }),
);

/** Why the chosen step can't be filled right now. */
export type FillHurdle = "unpainted" | "inverted" | "otherPicture";

const hurdleOf = (layer: Layer): FillHurdle | "elsewhere" | null => {
  const { mask } = layer;
  if (mask.kind !== "brush") return "elsewhere";
  if (hasOtherPicture(layer)) return "otherPicture";
  if (mask.inverted) return "inverted";
  // The proportions of the photo don't change whether there is anything.
  return paintedArea(mask, { width: 1, height: 1 }) ? null : "unpainted";
};

/** What the tool is for now: a step to paint on, and what is in the way there. */
export const fillStepAtom = make((get) => {
  const layer = get(editedLayerAtom);
  const hurdle = layer ? hurdleOf(layer) : "elsewhere";
  return layer && hurdle !== "elsewhere"
    ? { id: layer.id, hurdle, isFilled: isFilled(layer) }
    : null;
});

/** Whether a model filled the chosen step. */
export const isFilledAtom = make((get) => {
  const layer = get(editedLayerAtom);
  return layer !== null && isFilled(layer);
});

export interface FillAsk {
  /** The overlay to fill. */
  readonly layer: string;
  /** What should be there, or nothing to have it gone. */
  readonly text: string;
  readonly model: PictureModel.PictureChoice;
}

/** The photo as it was taken, with its spots healed and what fills other parts. */
const photoBefore = (draft: readonly Layer[], id: string): Layer[] => [
  { ...globalLayer, spots: partIn(draft, "heal") ?? [] },
  ...draft
    .filter((layer) => layer.id !== id && layer.visible && isFilled(layer))
    .map((layer) => ({
      ...layer,
      ...{ spots: [], reshape: [] },
    })),
];

/** The painted part of the photo, drawn as it is sent. */
const partFor = Effect.fnUntraced(function* (
  {
    mask,
    layer,
    model,
  }: Pick<FillAsk, "layer" | "model"> & {
    readonly mask: BrushMask;
  },
  get: FnContext,
) {
  const item = get(selectedItemAtom);
  const draft = get(activeEditsAtom)?.edits.draft;
  if (!item || !draft) return null;
  const { photo } = yield* getResult(get.registry, openPhotoAtom(item));
  const painted = paintedArea(mask, photo);
  if (!painted) return null;
  const region = regionFor(painted, photo, model.ratios, PAGE_POLICY.fill);
  const { bitmap } = yield* photo.render({
    overlays: photoBefore(layersIn(draft), layer),
    options: {
      longEdge: Math.max(photo.width, photo.height),
      view: viewOf(region, photo),
      plugins: [aiFill.id],
      once: true,
    },
  });
  yield* Effect.addFinalizer(() => Effect.sync(() => bitmap.close()));
  const aspect = photo.width / photo.height;
  const { strokes } = mask;
  const pictures = yield* picturesFor({
    ...{ drawn: bitmap, region, strokes, aspect },
  });
  return { ...pictures, region };
});

/** Once this photo is on screen, which it can still be, or be again later. */
const whenShown = (key: string, get: FnContext) =>
  toStream(get.registry, activeEditsAtom).pipe(
    Stream.filter((active) => active?.key === key),
    Stream.runHead,
  );

/** Puts what was made on its step, unless that is gone. */
const lay = Effect.fnUntraced(function* (
  {
    key,
    layer,
    picture,
    region,
  }: {
    readonly key: string;
    readonly layer: string;
    readonly picture: string;
    readonly region: Region;
  },
  get: FnContext,
) {
  const { registry } = get;
  yield* whenShown(key, get);
  const draft = registry.get(activeEditsAtom)?.edits.draft ?? [];
  if (!layersIn(draft).some(({ id }) => id === layer)) return;
  const filling = { picture, area: region.area };
  registry.set(editActionAtom, { _tag: "fillLayer", layer, filling });
});

const withPatience = Effect.timeoutOrElse({
  duration: PAGE_POLICY.fill.patience,
  orElse: () =>
    Effect.fail(
      new Model.ModelFailed({ reason: "away", message: "It took too long" }),
    ),
});

/** Fills a step, and answers with what the provider took for it. */
export const fillAtom = keepAlive(
  engineRuntime.fn(
    Effect.fnUntraced(
      function* ({ layer, text, model }: FillAsk, get: FnContext) {
        const active = get(activeEditsAtom);
        const mask = active
          ? layersIn(active.edits.draft).find(({ id }) => id === layer)?.mask
          : undefined;
        if (!active || mask?.kind !== "brush") return null;
        const part = yield* partFor({ mask, layer, model }, get);
        if (!part) return null;
        const { region, sent } = part;
        const access = yield* accessFor(get);
        const made = yield* PictureModel.make(access, {
          ...{ model: model.id, prompt: promptFor(text), pictures: sent },
          ratio: region.ratio,
          size: model.sizes.includes(PAGE_POLICY.fill.size)
            ? PAGE_POLICY.fill.size
            : undefined,
        }).pipe(withPatience);
        const picture = yield* keepPicture(yield* fitted(made, part));
        // Firefox asks the user, and nothing here waits for the answer.
        yield* Effect.forkDetach(keepStorage);
        get.registry.refresh(keptPictureAtom(picture));
        // It is paid for, so it waits for who has gone on to another photo.
        const placed = lay({ key: active.key, layer, picture, region }, get);
        if (get.registry.get(activeEditsAtom)?.key === active.key) {
          yield* placed;
        } else yield* Effect.forkDetach(placed);
        return { layer, cost: made.cost };
      },
      Effect.scoped,
      Effect.tapError((error) =>
        Effect.logError("Could not fill a part of a photo:", error),
      ),
    ),
  ),
);
