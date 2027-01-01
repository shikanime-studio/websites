import type { SaidDetails } from "../codec/details/details";
import type { LensProfile } from "../codec/sensor/lens-profile";
import type { ImageSource } from "../codec/source";
import type {
  AddedEffect,
  FoundPeople,
  Frame,
  Graph,
  RenderOptions,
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
import type { ExportOptions, Watermark } from "../output";
import type { Shelf } from "./bench";
import { Context, Effect, Layer, ScopedCache } from "effect";
import { NotOpen } from "../errors";
import { openBench, preparing } from "./bench";
import { exportPhoto } from "./export-photo";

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
export interface WithPictures {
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
    /** What someone says of the photo, to have in the file. */
    readonly details?: SaidDetails | undefined;
    readonly watermark?: Watermark | undefined;
  };

/** What a file with layers says of them. */
export interface NamedSteps {
  /** What the photo is called, without any step. */
  readonly original: string;
  /** The name of each step of the graph. */
  readonly names: readonly string[];
}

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
      const shelf: Shelf = { sources: new Map(), people: new Map() };
      const { sources, people } = shelf;
      const { bench, forget } = yield* openBench(shelf);
      const prepare = preparing(bench, people);
      let nextId = 1;

      const unload = (id: string) => {
        sources.delete(id);
        people.delete(id);
        return forget(id);
      };

      return Darkroom.of({
        gpu: Effect.map(bench, ({ engine: { largestSide } }) => ({
          largestSide,
        })),
        unload: (photo) => Effect.suspend(() => unload(photo)),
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
          const { engine, photo } = yield* prepare(id, options.pictures);
          return yield* exportPhoto({
            ...{ engine, photo, source, graph, options },
          });
        }, Effect.scoped),
      });
    }),
  );
}
