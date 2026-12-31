import type { Scope } from "effect";
import type { ImageSource } from "../codec/source";
import type {
  FoundPeople,
  LoadedPhoto,
  RenderEngine,
  RenderPlugin,
} from "../engine";
import type { DrawFailed, NoGpu } from "../errors";
import type { PictureLimits } from "../usual";
import type { DrawError, WithPictures } from "./darkroom";
import { Context, Duration, Effect, Exit, Layer, ScopedCache } from "effect";
import { makeRenderEngine, readPhoto, requestRenderDevice } from "../engine";
import { NotOpen } from "../errors";

/** A way to start an engine, with a signal for when its GPU is gone. */
export class Gpu extends Context.Service<
  Gpu,
  {
    readonly start: Effect.Effect<
      { readonly engine: RenderEngine; readonly lost: Effect.Effect<unknown> },
      DrawFailed | NoGpu,
      Scope.Scope
    >;
  }
>()("@shikanime-studio/images/worker/Gpu") {
  static readonly layer = (
    plugins: readonly RenderPlugin[],
    pictures?: PictureLimits,
  ) =>
    Layer.succeed(Gpu, {
      start: Effect.gen(function* () {
        const device = yield* requestRenderDevice;
        const engine = yield* makeRenderEngine(device, plugins, pictures);
        return { engine, lost: Effect.promise(() => device.lost) };
      }),
    });
}

/** An engine and the photos on its GPU, which go when it goes. */
interface Bench {
  readonly engine: RenderEngine;
  readonly photos: ScopedCache.ScopedCache<string, LoadedPhoto, DrawError>;
}

/** What outlives a GPU: the photos as they were given, and who is in them. */
export interface Shelf {
  readonly sources: Map<string, ImageSource>;
  readonly people: Map<string, FoundPeople>;
}

/** Keep what worked. A failure is tried again the next time. */
const timeToLive = (exit: Exit.Exit<unknown, unknown>) =>
  Exit.isSuccess(exit) ? Duration.infinity : Duration.zero;

/** Decodes a photo for an engine, until the scope closes. */
const develop = Effect.fnUntraced(function* (
  { largestSide, load }: RenderEngine,
  { sources }: Shelf,
  id: string,
): Effect.fn.Return<LoadedPhoto, DrawError, Scope.Scope> {
  const source = sources.get(id);
  if (!source) return yield* new NotOpen({ id });
  const photo = yield* readPhoto(source, largestSide);
  if (photo.kind !== "sensor") return yield* load(photo);
  return yield* load(photo).pipe(
    // The JPEG in the RAF takes a fraction of the memory.
    Effect.catchTag("OutOfGpuMemory", () =>
      Effect.flatMap(readPhoto(source, 0), load),
    ),
  );
});

/** Starts an engine. `onLost` runs once its GPU is gone. */
const start = Effect.fnUntraced(function* (
  shelf: Shelf,
  onLost: Effect.Effect<unknown>,
): Effect.fn.Return<Bench, DrawError, Gpu | Scope.Scope> {
  const { engine, lost } = yield* (yield* Gpu).start;
  yield* lost.pipe(Effect.andThen(onLost), Effect.forkScoped);
  const photos = yield* ScopedCache.makeWith({
    ...{ capacity: Infinity, timeToLive },
    lookup: (id: string) => develop(engine, shelf, id),
  });
  return { engine, photos };
});

/** One bench at a time, which starts when it is asked for. */
export const openBench = Effect.fnUntraced(function* (shelf: Shelf) {
  const gpu = yield* Gpu;
  const scope = yield* Effect.scope;
  const benches: ScopedCache.ScopedCache<"gpu", Bench, DrawError> =
    yield* ScopedCache.makeWith({
      ...{ capacity: 1, timeToLive },
      lookup: (_: "gpu") =>
        // Everything on the GPU is gone. The next render starts over.
        start(
          shelf,
          Effect.suspend(() =>
            Effect.forkIn(ScopedCache.invalidateAll(benches), scope),
          ),
        ).pipe(Effect.provideService(Gpu, gpu)),
    });
  return {
    bench: ScopedCache.get(benches, "gpu"),
    forget: Effect.fnUntraced(function* (id: string) {
      for (const { photos } of yield* ScopedCache.values(benches)) {
        yield* ScopedCache.invalidate(photos, id);
      }
    }),
  };
});

/** An engine, and a photo on it with what it is drawn with. */
export const preparing = (
  bench: Effect.Effect<Bench, DrawError>,
  people: Shelf["people"],
) =>
  Effect.fnUntraced(function* (
    id: string,
    named: WithPictures["pictures"] = {},
  ) {
    const { engine, photos } = yield* bench;
    const photo = yield* ScopedCache.get(photos, id);
    const pictures = new Map(
      yield* Effect.forEach(Object.entries(named), ([name, loaded]) =>
        Effect.map(
          ScopedCache.get(photos, loaded),
          (picture) => [name, picture] as const,
        ),
      ),
    );
    return { engine, photo: { ...photo, people: people.get(id), pictures } };
  });
