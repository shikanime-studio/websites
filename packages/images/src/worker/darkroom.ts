import type { Scope } from "effect";
import type { LensProfile } from "../codec/raf/raf-lens";
import type { ImageSource } from "../codec/source";
import type {
  AddedEffect,
  ExportOptions,
  FoundPeople,
  Frame,
  Graph,
  LoadedPhoto,
  RenderEngine,
  RenderOptions,
  RenderPlugin,
} from "../engine";
import type {
  DrawFailed,
  EffectRefused,
  NoGpu,
  OutOfGpuMemory,
  UnreadablePhoto,
} from "../errors";
import { Context, Duration, Effect, Exit, Layer, ScopedCache } from "effect";
import { readExif } from "../codec/exif/exif-read";
import {
  encodePhoto,
  makeRenderEngine,
  readPhoto,
  requestRenderDevice,
} from "../engine";
import { NotOpen } from "../errors";

export interface LoadedInfo {
  readonly photo: string;
  readonly width: number;
  readonly height: number;
  readonly lens?: LensProfile | undefined;
}

export interface GpuInfo {
  /** The most pixels along a side of a photo. A larger one is made smaller. */
  readonly largestSide: number;
}

export type DrawError =
  | DrawFailed
  | NoGpu
  | NotOpen
  | OutOfGpuMemory
  | UnreadablePhoto;

/** Loaded photos that overlays draw with, by the picture that they name. */
interface WithPictures {
  readonly pictures?: Readonly<Record<string, string>> | undefined;
}

/** How to draw, and with what. */
export type DrawnOptions = RenderOptions & WithPictures;

/** The file to make, and what to draw it with. */
export type DrawnExport = ExportOptions &
  Pick<RenderOptions, "added" | "plugins"> &
  WithPictures;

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
  static readonly layer = (plugins: readonly RenderPlugin[]) =>
    Layer.succeed(Gpu, {
      start: Effect.gen(function* () {
        const device = yield* requestRenderDevice;
        const engine = yield* makeRenderEngine(device, plugins);
        return { engine, lost: Effect.promise(() => device.lost) };
      }),
    });
}

/** An engine and the photos on its GPU, which go when it goes. */
interface Bench {
  readonly engine: RenderEngine;
  readonly photos: ScopedCache.ScopedCache<string, LoadedPhoto, DrawError>;
}

/** Keep what worked. A failure is tried again the next time. */
const timeToLive = (exit: Exit.Exit<unknown, unknown>) =>
  Exit.isSuccess(exit) ? Duration.infinity : Duration.zero;

/** The photos a worker is showing, and the GPU that draws them. */
export class Darkroom extends Context.Service<
  Darkroom,
  {
    /** Starts the engine that photos are then drawn with. */
    readonly gpu: Effect.Effect<GpuInfo, DrawError>;
    readonly load: (
      source: ImageSource,
    ) => Effect.Effect<LoadedInfo, DrawError>;
    readonly render: (
      photo: string,
      overlays: Graph,
      options: DrawnOptions,
    ) => Effect.Effect<Frame, DrawError>;
    readonly export: (
      photo: string,
      overlays: Graph,
      options: DrawnExport,
    ) => Effect.Effect<Blob, DrawError>;
    /** What masks of people go by, until told otherwise. */
    readonly setPeople: (
      photo: string,
      found: FoundPeople | null,
    ) => Effect.Effect<void, NotOpen>;
    readonly tryEffect: (
      effect: AddedEffect,
    ) => Effect.Effect<void, DrawError | EffectRefused>;
    readonly unload: (photo: string) => Effect.Effect<void>;
  }
>()("@shikanime-studio/images/worker/Darkroom") {
  static readonly layer = Layer.effect(
    Darkroom,
    Effect.gen(function* () {
      const gpu = yield* Gpu;
      const sources = new Map<string, ImageSource>();
      const people = new Map<string, FoundPeople>();
      let nextId = 1;

      /** Decode a photo for this engine, until the scope closes. */
      const develop = Effect.fnUntraced(function* (
        { largestSide, load }: RenderEngine,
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

      const layerScope = yield* Effect.scope;
      const benches: ScopedCache.ScopedCache<"gpu", Bench, DrawError> =
        yield* ScopedCache.makeWith({
          capacity: 1,
          timeToLive,
          lookup: Effect.fnUntraced(function* (
            _: "gpu",
          ): Effect.fn.Return<Bench, DrawError, Scope.Scope> {
            const { engine, lost } = yield* gpu.start;
            // Everything on the GPU is gone. The next render starts over.
            yield* lost.pipe(
              Effect.andThen(
                Effect.forkIn(ScopedCache.invalidateAll(benches), layerScope),
              ),
              Effect.forkScoped,
            );
            const photos = yield* ScopedCache.makeWith({
              capacity: Infinity,
              timeToLive,
              lookup: (id: string) => develop(engine, id),
            });
            return { engine, photos };
          }),
        });
      const bench = ScopedCache.get(benches, "gpu");

      const gpuInfo = Effect.map(bench, ({ engine: { largestSide } }) => ({
        largestSide,
      }));

      const unload = Effect.fnUntraced(function* (id: string) {
        sources.delete(id);
        people.delete(id);
        for (const { photos } of yield* ScopedCache.values(benches)) {
          yield* ScopedCache.invalidate(photos, id);
        }
      });

      const render = Effect.fnUntraced(function* (
        id: string,
        overlays: Graph,
        { pictures: named = {}, ...options }: DrawnOptions,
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
        const known = { ...photo, people: people.get(id), pictures };
        return yield* engine.render(known, overlays, options);
      });

      return Darkroom.of({
        gpu: gpuInfo,
        unload,
        load: Effect.fnUntraced(function* (source) {
          const id = String(nextId++);
          sources.set(id, source);
          const { width, height, lens } = yield* bench.pipe(
            Effect.flatMap(({ photos }) => ScopedCache.get(photos, id)),
            Effect.onError(() => unload(id)),
          );
          return { photo: id, width, height, lens };
        }),
        render,
        setPeople: Effect.fnUntraced(function* (id, found) {
          if (!sources.has(id)) return yield* new NotOpen({ id });
          if (found) people.set(id, found);
          else people.delete(id);
        }),
        tryEffect: (effect) =>
          Effect.flatMap(bench, ({ engine }) => engine.tryEffect(effect)),
        export: Effect.fnUntraced(function* (id, overlays, options) {
          const source = sources.get(id);
          if (!source) return yield* new NotOpen({ id });
          const tags = yield* readExif(source);
          const { longEdge = Infinity, plugins, added, pictures } = options;
          const { bitmap } = yield* render(id, overlays, {
            ...{ longEdge, plugins, added, pictures },
            once: true,
          });
          return yield* encodePhoto(bitmap, options, tags);
        }),
      });
    }),
  );
}
