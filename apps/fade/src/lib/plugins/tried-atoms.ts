import type { AddedEffect } from "@shikanime-studio/images";
import type { MutableHashMap } from "effect/MutableHashMap";
import type { AtomContext } from "effect/reactivity/Atom";
import type { FileItem } from "../photos/fs";
import type { Tried, Values } from "./tried";
import { picturesOf } from "@shikanime-studio/images";
import { Effect, Semaphore, Stream } from "effect";
import {
  empty as emptyCards,
  get as getCard,
  set as setCard,
} from "effect/MutableHashMap";
import { isSome } from "effect/Option";
import { getOrElse, isInitial, isSuccess } from "effect/reactivity/AsyncResult";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { openPictures } from "../backdrops/picture-atoms";
import { PAGE_POLICY } from "../config";
import { picturesToSend } from "../effects/bring-pictures";
import { readSource, tryDrawing } from "../effects/try-effect";
import { galleryViewAtom } from "../photos/gallery-atoms";
import { loadedPhotoAtom } from "../photos/loaded-photo-atom";
import { engineRuntime } from "../photos/photo-engine";
import { samplePhoto } from "./sample-photo";
import { shownValues, slidersOf, triedGraph, untriedGraph } from "./tried";

/** What each module does to the photo that is open. */

/** The photo to show them on, once it is known whether one is open. */
export const triedOnAtom = make((get): FileItem | null => {
  const view = get(galleryViewAtom);
  if (isInitial(view)) return null;
  const file = isSuccess(view) ? view.value.selectedFile : null;
  return file?.mimeType?.startsWith("image/") ? file : samplePhoto;
});

/** Whether that is a photo of one's own. */
export const hasPhotoAtom = make((get) => {
  const item = get(triedOnAtom);
  return item !== null && item !== samplePhoto;
});

/** Each is made in a page of its own, which takes memory. */
const making = Semaphore.makeUnsafe(2);

const makeTried = Effect.fnUntraced(function* (tried: Tried) {
  switch (tried._tag) {
    case "effect":
      return yield* readSource(tried.source).pipe(
        Effect.tap(tryDrawing),
        making.withPermits(1),
      );
    case "own":
      return tried.effect;
    case "preset":
    case "tool":
      return null;
  }
});

/** The effect that a module is, or nothing for all others. Made once. */
export const triedEffectAtom = family((tried: Tried) =>
  keepAlive(engineRuntime.atom(makeTried(tried))),
);

/**
 * Whether one of the marketplace is still being made here for the first time.
 * Nobody knows which sliders it has until then.
 */
export const isMakingAtom = family((tried: Tried) =>
  make(
    (get) => tried._tag === "effect" && isInitial(get(triedEffectAtom(tried))),
  ),
);

/** The pictures that it draws with, once they are on this device. */
export const triedPicturesAtom = family((tried: Tried) =>
  engineRuntime.atom((get) =>
    Effect.flatMap(get.result(triedEffectAtom(tried)), (effect) =>
      effect ? picturesToSend(effect) : Effect.succeed([]),
    ),
  ),
);

const movedAtom = family((_: Tried) => make<Values>({}));

/** Where its sliders are. Nothing keeps that once it is not looked at. */
export const triedValuesAtom = family((tried: Tried) =>
  writable(
    (get): Values => {
      const effect = getOrElse(get(triedEffectAtom(tried)), () => null);
      const start = shownValues(tried, slidersOf(tried, effect));
      return { ...start, ...get(movedAtom(tried)) };
    },
    (ctx, moved: Values) =>
      ctx.set(movedAtom(tried), { ...ctx.get(movedAtom(tried)), ...moved }),
  ),
);

/** The photo, and what it is drawn with. */
const shownOn = Effect.fnUntraced(function* (get: AtomContext) {
  const item = get(triedOnAtom);
  if (!item) return yield* Effect.never;
  return (yield* get.result(loadedPhotoAtom(item))).photo;
});
const drawnWith = Effect.fnUntraced(function* (
  { registry }: AtomContext,
  effect: AddedEffect | null,
) {
  if (!effect) return {};
  const pictures = yield* openPictures(registry, picturesOf(effect));
  return { added: [effect], pictures };
});

/** The photo as it is without any plugin. */
export const untriedAtom = family((longEdge: number) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const photo = yield* shownOn(get);
      const options = { longEdge };
      return yield* photo.render({ overlays: untriedGraph, options });
    }).pipe(Effect.map(({ bitmap }) => bitmap)),
  ),
);

/** A list has many, and what is opened next must not wait for them all. */
const drawingCards = Semaphore.makeUnsafe(1);

/** The cards of a photo, for who opens a module and comes back to the list. */
const drawnCards = new WeakMap<object, MutableHashMap<Tried, ImageBitmap>>();
const cardsOf = (photo: object) => {
  const cards = drawnCards.get(photo) ?? emptyCards<Tried, ImageBitmap>();
  drawnCards.set(photo, cards);
  return cards;
};

/** The photo with a module where its sliders are at first, for its card. */
export const cardAtom = family((tried: Tried) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const photo = yield* shownOn(get);
      const cards = cardsOf(photo);
      const drawn = getCard(cards, tried);
      if (isSome(drawn)) return drawn.value;
      yield* Effect.sleep(PAGE_POLICY.rest.cards);
      return yield* Effect.gen(function* () {
        const effect = yield* get.result(triedEffectAtom(tried));
        const values = shownValues(tried, slidersOf(tried, effect));
        const using = yield* drawnWith(get, effect);
        const options = {
          longEdge: PAGE_POLICY.edge.card,
          finest: PAGE_POLICY.edge.finestSmall,
          ...using,
        };
        const overlays = triedGraph(tried, values);
        const { bitmap } = yield* photo.render({ overlays, options });
        setCard(cards, tried, bitmap);
        return bitmap;
      }).pipe(drawingCards.withPermits(1));
    }),
  ),
);

/** The same, larger, and again whenever its sliders are moved. */
export const triedAtom = family((tried: Tried) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const photo = yield* shownOn(get);
      const effect = yield* get.result(triedEffectAtom(tried));
      const using = yield* drawnWith(get, effect);
      const options = {
        longEdge: PAGE_POLICY.edge.page,
        finest: PAGE_POLICY.edge.finest,
        ...using,
      };
      return get.stream(triedValuesAtom(tried)).pipe(
        Stream.map((values) => ({
          overlays: triedGraph(tried, values, effect),
          options,
        })),
        photo.frames,
        Stream.mapEffect((drawn) => Effect.fromResult(drawn)),
        Stream.map(({ bitmap }) => bitmap),
      );
    }).pipe(Stream.unwrap),
  ),
);
