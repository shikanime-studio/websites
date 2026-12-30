import type { AddedEffect } from "@shikanime-studio/images";
import type { AtomContext } from "effect/reactivity/Atom";
import type { FileItem } from "../photos/fs";
import type { Tried, Values } from "./tried";
import { Effect, Semaphore, Stream } from "effect";
import { getOrElse, isInitial, isSuccess } from "effect/reactivity/AsyncResult";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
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

/** As wide as the page has room for, on dense screens too. */
const LongEdge = 1600;

/** The photo, and what it is drawn with. */
const shownOn = Effect.fnUntraced(function* (get: AtomContext) {
  const item = get(triedOnAtom);
  if (!item) return yield* Effect.never;
  return (yield* get.result(loadedPhotoAtom(item))).photo;
});
const drawnWith = (effect: AddedEffect | null) =>
  effect ? { added: [effect] } : {};

/** The photo as it is without any plugin. */
export const untriedAtom = engineRuntime.atom((get) =>
  Effect.gen(function* () {
    const photo = yield* shownOn(get);
    const options = { longEdge: LongEdge };
    return yield* photo.render({ overlays: untriedGraph, options });
  }).pipe(Effect.map(({ bitmap }) => bitmap)),
);

/** The photo with a module, and again whenever its sliders are moved. */
export const triedAtom = family((tried: Tried) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const photo = yield* shownOn(get);
      const effect = yield* get.result(triedEffectAtom(tried));
      const options = { longEdge: LongEdge, ...drawnWith(effect) };
      return get.stream(triedValuesAtom(tried)).pipe(
        Stream.map((values) => ({
          overlays: triedGraph(tried, values),
          options,
        })),
        photo.frames,
        Stream.mapEffect((drawn) => Effect.fromResult(drawn)),
        Stream.map(({ bitmap }) => bitmap),
      );
    }).pipe(Stream.unwrap),
  ),
);
