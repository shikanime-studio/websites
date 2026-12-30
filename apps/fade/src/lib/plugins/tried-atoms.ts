import type { ListedPlugin } from "@shikanime-studio/effects/listed";
import type { AddedEffect } from "@shikanime-studio/images";
import type { AtomContext } from "effect/reactivity/Atom";
import type { FileItem } from "../photos/fs";
import type { Values } from "./tried";
import { Effect, Semaphore, Stream } from "effect";
import { getOrElse, isInitial, isSuccess } from "effect/reactivity/AsyncResult";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { readSource, tryDrawing } from "../effects/try-effect";
import { galleryViewAtom } from "../photos/gallery-atoms";
import { loadedPhotoAtom } from "../photos/loaded-photo-atom";
import { engineRuntime } from "../photos/photo-engine";
import { samplePhoto } from "./sample-photo";
import { shownValues, slidersOf, triedGraph, untriedGraph } from "./tried";

/** What plugins of the marketplace look like, on the photo that is open. */

/** The photo to show them on, once it is known whether one is open. */
export const triedOnAtom = make((get): FileItem | null => {
  const view = get(galleryViewAtom);
  if (isInitial(view)) return null;
  const file = isSuccess(view) ? view.value.selectedFile : null;
  return file?.mimeType?.startsWith("image/") ? file : samplePhoto;
});

/** Each is made in a page of its own, which takes memory. */
const making = Semaphore.makeUnsafe(2);

const noEffect = Effect.succeed<AddedEffect | null>(null);

/** The effect that a plugin is, or nothing for a preset. Made once. */
export const triedEffectAtom = family((listed: ListedPlugin) =>
  keepAlive(
    engineRuntime.atom(
      listed._tag === "preset"
        ? noEffect
        : readSource(listed.source).pipe(
            Effect.tap(tryDrawing),
            making.withPermits(1),
          ),
    ),
  ),
);

const movedAtom = family((_: ListedPlugin) => make<Values>({}));

/** Where its sliders are. Nothing keeps that once it is not looked at. */
export const triedValuesAtom = family((listed: ListedPlugin) =>
  writable(
    (get): Values => {
      const effect = getOrElse(get(triedEffectAtom(listed)), () => null);
      const start = shownValues(listed, slidersOf(listed, effect));
      return { ...start, ...get(movedAtom(listed)) };
    },
    (ctx, moved: Values) =>
      ctx.set(movedAtom(listed), { ...ctx.get(movedAtom(listed)), ...moved }),
  ),
);

/** As wide as a card or a phone, on dense screens too. */
export const CardEdge = 640;
export const PageEdge = 1600;
type Edge = typeof CardEdge | typeof PageEdge;

/** The photo, and which effects of the marketplace it is drawn with. */
const shownOn = Effect.fnUntraced(function* (get: AtomContext) {
  const item = get(triedOnAtom);
  if (!item) return yield* Effect.never;
  return (yield* get.result(loadedPhotoAtom(item))).photo;
});
const drawnWith = (effect: AddedEffect | null) =>
  effect ? { added: [effect] } : {};

/** The photo as it is without any plugin. */
export const untriedAtom = family((longEdge: Edge) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const photo = yield* shownOn(get);
      const options = { longEdge };
      return yield* photo.render({ overlays: untriedGraph, options });
    }).pipe(Effect.map(({ bitmap }) => bitmap)),
  ),
);

/** The photo with a plugin where its sliders are at first, for its card. */
export const cardAtom = family((listed: ListedPlugin) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const photo = yield* shownOn(get);
      const effect = yield* get.result(triedEffectAtom(listed));
      const values = shownValues(listed, slidersOf(listed, effect));
      const options = { longEdge: CardEdge, ...drawnWith(effect) };
      const overlays = triedGraph(listed, values);
      return (yield* photo.render({ overlays, options })).bitmap;
    }),
  ),
);

/** The same, larger, and again whenever its sliders are moved. */
export const triedAtom = family((listed: ListedPlugin) =>
  engineRuntime.atom((get) =>
    Effect.gen(function* () {
      const photo = yield* shownOn(get);
      const effect = yield* get.result(triedEffectAtom(listed));
      const options = { longEdge: PageEdge, ...drawnWith(effect) };
      return get.stream(triedValuesAtom(listed)).pipe(
        Stream.map((values) => ({
          overlays: triedGraph(listed, values),
          options,
        })),
        photo.frames,
        Stream.mapEffect((drawn) => Effect.fromResult(drawn)),
        Stream.map(({ bitmap }) => bitmap),
      );
    }).pipe(Stream.unwrap),
  ),
);
