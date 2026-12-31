import type { Watermark } from "@shikanime-studio/images";
import type { AtomContext, FnContext } from "effect/reactivity/Atom";
import type { Choice, Shown } from "./watermark";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { fitSize, openWatermark } from "@shikanime-studio/images";
import { Effect, Equal } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  fn,
  keepAlive,
  kvs,
  make,
  runtime,
  withEquality,
  writable,
} from "effect/reactivity/Atom";
import { keptPictureAtom } from "../backdrops/picture-atoms";
import { keepPicture } from "../backdrops/pictures-store";
import { shownPlaceAtom } from "../photos/zoom-atoms";
import { pluginsOffAtom } from "../plugins/off-atoms";
import { keepStorage } from "../projects/place";
import { workspaceAtom } from "../workspace/workspace-atoms";
import { readLogo } from "./logo";
import {
  ChoiceSchema,
  lacksLogo,
  layingOf,
  LogoUnchosen,
  shownOf,
  UsualChoice,
  WatermarkId,
  WatermarkMissing,
} from "./watermark";

/** Whether the module is on. */
export const hasWatermarkAtom = make(
  (get) => !get(pluginsOffAtom).includes(WatermarkId),
);

/** Kept in this browser, for all projects: it is of who exports. */
const keptChoiceAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-watermark",
    schema: ChoiceSchema,
    defaultValue: () => UsualChoice,
  }),
);

export const watermarkChoiceAtom = writable(
  (get) => get(keptChoiceAtom),
  (ctx, change: Partial<Choice>) =>
    ctx.set(keptChoiceAtom, { ...ctx.get(keptChoiceAtom), ...change }),
);

/** What of it there is to see. The same as before when only its place changes. */
const wantedAtom = make((get): Shown | null =>
  get(hasWatermarkAtom) ? shownOf(get(watermarkChoiceAtom)) : null,
).pipe(withEquality(Equal.equals));

/** Never the one before, which would be in the file of a hasty export. */
const Settled = { suspendOnWaiting: true };

/** The logo itself, from where the panel has it too. */
const logoOf = (get: AtomContext, id: string) =>
  get.result(keptPictureAtom(id), Settled).pipe(
    Effect.map((picture): Watermark["shows"] => ({ _tag: "picture", picture })),
    Effect.catchTag("PictureMissing", () => new WatermarkMissing({ id })),
  );

/** The same with the logo itself. */
const showsAtom = make(
  Effect.fnUntraced(function* (get: AtomContext) {
    const shown = get(wantedAtom);
    return shown?._tag === "picture" ? yield* logoOf(get, shown.id) : shown;
  }),
);

/** Whether the module waits for a logo, which nobody would see in the file. */
const waitsForLogoAtom = make(
  (get) => get(hasWatermarkAtom) && lacksLogo(get(watermarkChoiceAtom)),
);

/** What exports get now, or nothing, or why there can be no export. */
export const watermarkAtom = make(
  Effect.fnUntraced(function* (get: AtomContext) {
    if (get(waitsForLogoAtom)) return yield* new LogoUnchosen();
    const shows = yield* get.result(showsAtom, Settled);
    const laying = layingOf(get(watermarkChoiceAtom));
    return shows ? ({ shows, ...laying } satisfies Watermark) : undefined;
  }),
);

const openedAtom = make((get) =>
  Effect.flatMap(get.result(showsAtom), (shows) =>
    shows ? openWatermark(shows) : Effect.succeed(null),
  ).pipe(
    Effect.tapError((error) =>
      Effect.logWarning("Could not show the watermark:", error),
    ),
  ),
);

/** What draws it over the photo on screen, which only Export does. */
export const shownWatermarkAtom = make((get) => {
  if (get(workspaceAtom) !== "export" || !get(wantedAtom)) return null;
  const draw = AsyncResult.getOrElse(get(openedAtom), () => null);
  const laying = layingOf(get(watermarkChoiceAtom));
  return draw && ((photo: Parameters<typeof draw>[0]) => draw(photo, laying));
});

/** Whether it is on screen along the bottom of the photo. */
export const isWatermarkBelowAtom = make(
  (get) =>
    get(shownWatermarkAtom) !== null &&
    get(watermarkChoiceAtom).anchor.down === "bottom",
);

/** The most pixels to draw it for: a photo up close is far larger. */
const DrawnLongEdge = 4096;

/** It as a picture, and where it lies on the photo on screen. */
export const laidWatermarkAtom = make((get) => {
  const draw = get(shownWatermarkAtom);
  const shown = get(shownPlaceAtom);
  if (!draw || !shown) return null;
  const { place, ratio } = shown;
  const whole = fitSize(place.width, place.height, DrawnLongEdge);
  const { canvas, area } = draw(whole);
  return {
    ...{ place, ratio, whole, area },
    bitmap: canvas.transferToImageBitmap(),
  };
});

/** Keeps a logo, which is on the photos unless someone chose a text or none. */
export const chooseLogoAtom = fn(
  Effect.fnUntraced(function* (file: File, { registry }: FnContext) {
    const id = yield* keepPicture(yield* readLogo(file));
    // Firefox asks the user, and nothing here waits for the answer.
    yield* Effect.forkDetach(keepStorage);
    // It may have been missing until now.
    registry.refresh(keptPictureAtom(id));
    registry.set(watermarkChoiceAtom, { picture: id });
  }),
);
