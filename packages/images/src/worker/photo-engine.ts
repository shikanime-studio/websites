import type { Result, Scope } from "effect";
import type { RpcClientError } from "effect/rpc";
import type { ExifTagEntry } from "../codec/exif/exif";
import type { LensProfile } from "../codec/sensor/lens-profile";
import type { ImageSource } from "../codec/source";
import type {
  AddedEffect,
  FoundPeople,
  Frame,
  Graph,
  Shortfall,
} from "../engine";
import type {
  AlreadyOpen,
  CopyDamaged,
  EditRefused,
  EffectRefused,
  NotOpen,
  PhotoChanged,
  StorageFailed,
  TooManyPixels,
  UnreadablePhoto,
} from "../errors";
import type { DrawError, DrawnExport, DrawnOptions, GpuInfo } from "./darkroom";
import type { FieldValues, OpenedCopy } from "./workspace";
import { BrowserWorker } from "@effect/platform-browser";
import { Context, Effect, Layer, Schedule, Stream } from "effect";
import { RpcClient } from "effect/rpc";
import { addedIn } from "../engine";
import { EffectTooSlow } from "../errors";
import { ImageRpcs } from "./contract";

/** The worker itself is gone, rather than the photo being at fault. */
type WorkerGone = RpcClientError.RpcClientError;

/** What to draw, and how large. */
export interface Drawing {
  readonly overlays: Graph;
  readonly options: DrawnOptions;
}

export interface OpenPhoto {
  /** For drawings of other photos with this one in them. */
  readonly id: string;
  /** As displayed: a photo taken sideways is already turned. */
  readonly width: number;
  readonly height: number;
  /** What the lens did to it, if the camera says. */
  readonly lens?: LensProfile | undefined;
  /** Why it is shown with less than its file holds, if it is. */
  readonly shortfall?: Shortfall | undefined;
  readonly render: (
    drawing: Drawing,
  ) => Effect.Effect<Frame, DrawError | EffectTooSlow | WorkerGone>;
  /**
   * Who is in the photo, for masks of people. They cover nothing before, and
   * nothing again after `null`. What is on screen has to be drawn anew.
   */
  readonly setPeople: (
    found: FoundPeople | null,
  ) => Effect.Effect<void, NotOpen | WorkerGone>;
  /** The photo drawn at full size, or as large as asked, as a new file. */
  readonly export: (
    overlays: Graph,
    options: DrawnExport,
  ) => Effect.Effect<Blob, DrawError | TooManyPixels | WorkerGone>;
  /**
   * Draw each drawing in turn. When they come faster than frames, only the
   * newest is drawn, and those before it are skipped. Losing the GPU costs a
   * moment. A drawing that fails even so does not end the stream: the next one
   * may well be drawn.
   */
  readonly frames: <E, R>(
    drawings: Stream.Stream<Drawing, E, R>,
  ) => Stream.Stream<
    Result.Result<Frame, DrawError | EffectTooSlow | WorkerGone>,
    E,
    R
  >;
}

/**
 * The metadata of a photo, in a private copy. When its scope closes, unsaved
 * edits are kept for the next visit.
 */
export interface WorkingCopy {
  readonly status: OpenedCopy["status"];
  /** The fields that can be edited, as they were when it was opened. */
  readonly fields: FieldValues;
  /** Change one field, writing only its bytes. */
  readonly setField: (
    id: string,
    value: number | string,
  ) => Effect.Effect<
    number | string | null,
    CopyDamaged | EditRefused | NotOpen | WorkerGone
  >;
  /** Write the changed fields to the photo. */
  readonly save: (
    target: FileSystemFileHandle,
  ) => Effect.Effect<
    { readonly bytesWritten: number },
    CopyDamaged | NotOpen | PhotoChanged | StorageFailed | WorkerGone
  >;
  /** Forget the unsaved edits when the scope closes. */
  readonly discard: Effect.Effect<void>;
}

/** A lost GPU fails the frame it was on. The worker then starts over. */
const AfterGpuLoss = {
  while: ({ _tag }: { readonly _tag: string }) => _tag === "DrawFailed",
  schedule: Schedule.spaced("100 millis"),
  times: 3,
};

/**
 * How long a drawing may take with effects that someone added. A slow GPU has
 * done with any that ends by then, also when it starts over in between.
 */
const Patience = "20 seconds";

/** Drawings without such effects take as long as they need. */
function inTime<A, E, R>(
  { overlays, options }: Drawing,
  draw: Effect.Effect<A, E, R>,
): Effect.Effect<A, E | EffectTooSlow, R> {
  const effects = addedIn(overlays, options.added ?? []);
  if (effects.length === 0) return draw;
  return Effect.timeoutOrElse(draw, {
    duration: Patience,
    orElse: () => Effect.fail(new EffectTooSlow({ effects })),
  });
}

type Picked = ImageSource & { readonly file: File };

type Client = Effect.Success<typeof newClient>;
const newClient = RpcClient.make(ImageRpcs);

/** Decodes a photo, and lets it go with the scope. */
const openPhoto = (client: Client) =>
  Effect.fnUntraced(function* (source: Picked) {
    const { photo, width, height, lens, shortfall } =
      yield* Effect.acquireRelease(client.load(source), (loaded) =>
        Effect.ignore(client.unload(loaded)),
      );
    const render = (drawing: Drawing) => client.render({ photo, ...drawing });
    return {
      ...{ id: photo, width, height, lens, shortfall },
      render: (drawing) => inTime(drawing, render(drawing)),
      setPeople: (found) => client.people({ photo, found }),
      export: (overlays, options) =>
        client.export({ photo, overlays, options }),
      frames: (drawings) =>
        drawings.pipe(
          Stream.buffer({ capacity: 1, strategy: "sliding" }),
          Stream.mapEffect((drawing) =>
            inTime(
              drawing,
              render(drawing).pipe(Effect.retry(AfterGpuLoss)),
            ).pipe(Effect.result),
          ),
        ),
    } satisfies OpenPhoto;
  });

/** Opens a working copy, and closes it with the scope. */
const editPhoto = (client: Client) =>
  Effect.fnUntraced(function* (source: Picked) {
    let isDiscarded = false;
    const { session, status, fields } = yield* Effect.acquireRelease(
      client.open(source),
      (opened) =>
        Effect.suspend(() =>
          client.close({ session: opened.session, discard: isDiscarded }),
        ).pipe(Effect.ignore),
    );
    return {
      status,
      fields,
      setField: (id, value) => client.edit({ session, id, value }),
      save: (target) => client.save({ session, target }),
      discard: Effect.sync(() => {
        isDiscarded = true;
      }),
    } satisfies WorkingCopy;
  });

/** The engine as an app uses it. Messages and ids stay behind it. */
export class PhotoEngine extends Context.Service<
  PhotoEngine,
  {
    readonly exif: (
      source: Picked,
    ) => Effect.Effect<readonly ExifTagEntry[], UnreadablePhoto | WorkerGone>;
    /** A small WebP of the photo as the camera made it. */
    readonly thumbnail: (
      source: Picked,
      longEdge: number,
    ) => Effect.Effect<Blob, UnreadablePhoto | WorkerGone>;
    /** Whether photos can be drawn here. Fails as `open` does. */
    readonly gpu: Effect.Effect<GpuInfo, DrawError | WorkerGone>;
    /** Decode a photo to draw it. Fails with `NoGpu` without WebGPU. */
    readonly open: (
      source: Picked,
    ) => Effect.Effect<OpenPhoto, DrawError | WorkerGone, Scope.Scope>;
    /** Whether an effect draws, before a photo is drawn with it. */
    readonly tryEffect: (
      effect: AddedEffect,
    ) => Effect.Effect<void, DrawError | EffectRefused | WorkerGone>;
    readonly edit: (
      source: Picked,
    ) => Effect.Effect<
      WorkingCopy,
      AlreadyOpen | StorageFailed | WorkerGone,
      Scope.Scope
    >;
  }
>()("@shikanime-studio/images/worker/PhotoEngine") {
  static readonly make = Effect.map(newClient, (client) =>
    PhotoEngine.of({
      exif: (source) => client.exif(source),
      thumbnail: (source, longEdge) =>
        client.thumbnail({ ...source, longEdge }),
      gpu: client.gpu(),
      tryEffect: (effect) => client.tryEffect({ effect }),
      open: openPhoto(client),
      edit: editPhoto(client),
    }),
  );

  /** The engine in a worker of its own, stopped when the layer is. */
  static readonly layer = (spawn: () => Worker | MessagePort) =>
    // Built anew each time: layers are shared by identity, workers must not be.
    Layer.effect(PhotoEngine, PhotoEngine.make).pipe(
      Layer.provide(
        // One worker owns the GPU and the files, and answers in any order.
        RpcClient.layerProtocolWorker({ size: 1, concurrency: Infinity }),
      ),
      Layer.provide(BrowserWorker.layer(spawn)),
    );
}
