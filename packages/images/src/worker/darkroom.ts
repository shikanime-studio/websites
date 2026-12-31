import type { Scope } from "effect";
import type { LensProfile } from "../codec/sensor/lens-profile";
import type { ImageSource } from "../codec/source";
import type {
  AddedEffect,
  DrawnLayer,
  FoundPeople,
  Frame,
  Graph,
  LoadedPhoto,
  RenderEngine,
  RenderOptions,
  RenderPlugin,
  Shortfall,
} from "../engine";
import type {
  DrawFailed,
  EffectRefused,
  NoGpu,
  OutOfGpuMemory,
  TooManyPixels,
  UnreadablePhoto,
} from "../errors";
import type {
  Drawing,
  DrawWatermark,
  ExportOptions,
  TakenLayer,
  Watermark,
} from "../output";
import { Context, Duration, Effect, Exit, Layer, ScopedCache } from "effect";
import { readExif } from "../codec/exif/exif-read";
import { makeRenderEngine, readPhoto, requestRenderDevice } from "../engine";
import { NotOpen } from "../errors";
import {
  canHaveOpacity,
  encodeDrawing,
  openWatermark,
  settleOptions,
} from "../output";

export interface LoadedInfo {
  readonly photo: string;
  readonly width: number;
  readonly height: number;
  readonly lens?: LensProfile | undefined;
  readonly shortfall?: Shortfall | undefined;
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
  WithPictures & {
    readonly named?: NamedSteps | undefined;
    /** A packet of XMP to put in a TIFF. */
    readonly packet?: Uint8Array | undefined;
    readonly watermark?: Watermark | undefined;
  };

/** What a file with layers says of them. */
export interface NamedSteps {
  /** What the photo is called, without any step. */
  readonly original: string;
  /** The name of each step of the graph. */
  readonly names: readonly string[];
}

/** As the names of steps are, it is saved in English. */
const WatermarkName = "Watermark";

/** What draws it on a photo, where it is to be. */
const drawingWatermark = ({ shows, ...laying }: Watermark) =>
  Effect.map(
    openWatermark(shows),
    (draw): DrawWatermark =>
      (photo) =>
        draw(photo, laying),
  );

/** What lies over all steps, as the layer above theirs. */
const watermarkLayer = (picture: Drawing): TakenLayer => ({
  ...{ name: WatermarkName, opacity: 1 },
  draw: Effect.succeed({ picture, mask: null }),
});

/** A layer goes by its last step. */
const nameOf = ({ original, names }: NamedSteps, { upTo }: DrawnLayer) =>
  upTo === 0 ? original : (names[upTo - 1] ?? String(upTo));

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
    ) => Effect.Effect<Blob, DrawError | TooManyPixels>;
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

      /** An engine, and a photo on it with what it is drawn with. */
      const prepare = Effect.fnUntraced(function* (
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
        return {
          engine,
          photo: { ...photo, people: people.get(id), pictures },
        };
      });

      return Darkroom.of({
        gpu: gpuInfo,
        unload,
        load: Effect.fnUntraced(function* (source) {
          const id = String(nextId++);
          sources.set(id, source);
          const { width, height, lens, shortfall } = yield* bench.pipe(
            Effect.flatMap(({ photos }) => ScopedCache.get(photos, id)),
            Effect.onError(() => unload(id)),
          );
          return { photo: id, width, height, lens, shortfall };
        }),
        render: Effect.fnUntraced(function* (id, graph, options) {
          const { pictures, ...drawn } = options;
          const { engine, photo } = yield* prepare(id, pictures);
          return yield* engine.render(photo, graph, drawn);
        }),
        setPeople: Effect.fnUntraced(function* (id, found) {
          if (!sources.has(id)) return yield* new NotOpen({ id });
          if (found) people.set(id, found);
          else people.delete(id);
        }),
        tryEffect: (effect) =>
          Effect.flatMap(bench, ({ engine }) => engine.tryEffect(effect)),
        export: Effect.fnUntraced(function* (id, graph, options) {
          const source = sources.get(id);
          if (!source) return yield* new NotOpen({ id });
          const tags = yield* readExif(source);
          const { plugins, added, pictures, named, packet } = options;
          const settled = settleOptions(options);
          const { engine, photo } = yield* prepare(id, pictures);
          const how = { longEdge: settled.longEdge, plugins, added };
          const watermark =
            options.watermark && (yield* drawingWatermark(options.watermark));
          const drawing = yield* engine.deliver(photo, graph, {
            ...how,
            watermark,
          });
          const layers =
            settled.layers === "steps" && named
              ? [
                  ...engine.layers(photo, graph, how).map((layer) => ({
                    name: nameOf(named, layer),
                    opacity: layer.opacity,
                    draw: engine.deliverLayer(photo, graph, layer, how),
                  })),
                  ...(drawing.watermark
                    ? [watermarkLayer(drawing.watermark)]
                    : []),
                ]
              : undefined;
          return yield* encodeDrawing(drawing, settled, {
            ...{ tags, layers, packet },
            hasOpacity: canHaveOpacity(source),
          });
        }, Effect.scoped),
      });
    }),
  );
}
