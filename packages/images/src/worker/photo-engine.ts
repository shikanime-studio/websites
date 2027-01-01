import type { Cause, Scope } from "effect";
import type { RpcClientError } from "effect/rpc";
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
} from "../errors";
import type { DrawingPatience } from "../usual";
import type { DrawError, DrawnExport, DrawnOptions, GpuInfo } from "./darkroom";
import type { FieldValues, OpenedCopy } from "./workspace";
import { BrowserWorker } from "@effect/platform-browser";
import {
  Context,
  Effect,
  Layer,
  Queue,
  Result,
  Schedule,
  Stream,
} from "effect";
import { RpcClient } from "effect/rpc";
import { addedIn } from "../engine";
import { EffectTooSlow } from "../errors";
import { usualPatience } from "../usual";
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
   * Draw each drawing in turn. One with `finest` is first drawn without it, and
   * as asked once no other came for a moment: that is a second frame. When they
   * come faster than frames, only the newest is drawn, and those before it are
   * skipped. Losing the GPU costs a moment. A drawing that fails even so does not end the stream: the next one
   * may well be drawn. `onDrawn` is told when one is done with, either way.
   */
  readonly frames: <E, R>(
    drawings: Stream.Stream<Drawing, E, R>,
    options?: {
      readonly onDrawn?: (drawing: Drawing) => Effect.Effect<void>;
    },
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
const afterGpuLoss = ({ pause, times }: DrawingPatience["again"]) => ({
  while: ({ _tag }: { readonly _tag: string }) => _tag === "DrawFailed",
  schedule: Schedule.spaced(pause),
  times,
});

/** Drawings without such effects take as long as they need. */
function inTime<A, E, R>(
  { overlays, options }: Drawing,
  draw: Effect.Effect<A, E, R>,
  { added }: Pick<DrawingPatience, "added">,
): Effect.Effect<A, E | EffectTooSlow, R> {
  const effects = addedIn(overlays, options.added ?? []);
  if (effects.length === 0) return draw;
  return Effect.timeoutOrElse(draw, {
    duration: added,
    orElse: () => Effect.fail(new EffectTooSlow({ effects })),
  });
}

type Picked = ImageSource & { readonly file: File };

type Client = Effect.Success<typeof newClient>;
const newClient = RpcClient.make(ImageRpcs);

/** The same drawing, without what takes long. */
const quickOf = ({ overlays, options }: Drawing): Drawing => ({
  overlays,
  options: { ...options, quick: true },
});

interface Goes<F> {
  readonly quick: (drawing: Drawing) => Effect.Effect<Result.Result<Frame, F>>;
  readonly refined: (
    drawing: Drawing,
  ) => Stream.Stream<Result.Result<Frame, F>>;
}

/** Draws the newest quickly, and then better, until there is a newer one. */
const inTwoGoes = <E, R, F>(
  drawings: Stream.Stream<Drawing, E, R>,
  { quick, refined }: Goes<F>,
) =>
  Effect.gen(function* () {
    /** What to draw better next, or nothing, which ends the one before. */
    const rough = yield* Queue.unbounded<Drawing | null, Cause.Done>();
    const first = Effect.fnUntraced(function* (drawing: Drawing) {
      yield* Queue.offer(rough, null);
      const drawn = yield* quick(drawing);
      if (Result.isSuccess(drawn) && drawn.success.isRough) {
        yield* Queue.offer(rough, drawing);
      }
      return drawn;
    });
    return Stream.merge(
      drawings.pipe(
        Stream.buffer({ capacity: 1, strategy: "sliding" }),
        Stream.mapEffect(first),
        Stream.ensuring(Queue.end(rough)),
      ),
      Stream.fromQueue(rough).pipe(
        Stream.switchMap((drawing) =>
          drawing ? refined(drawing) : Stream.empty,
        ),
      ),
    );
  }).pipe(Stream.unwrap);

/** Decodes a photo, and lets it go with the scope. */
const openPhoto = (client: Client, patience: DrawingPatience) =>
  Effect.fnUntraced(function* (source: Picked) {
    const { photo, width, height, lens, shortfall } =
      yield* Effect.acquireRelease(client.load(source), (loaded) =>
        Effect.ignore(client.unload(loaded)),
      );
    const render = (drawing: Drawing) => client.render({ photo, ...drawing });
    const inOneGo = (drawing: Drawing) =>
      inTime(drawing, render(drawing), patience);
    /** As a file shows it, unless that takes too long. */
    const atBest = (drawing: Drawing) =>
      drawing.options.finest === undefined
        ? inOneGo(drawing)
        : Effect.catchTag(inOneGo(drawing), "EffectTooSlow", () =>
            inOneGo(quickOf(drawing)),
          );
    /** What is on screen already is good enough where this fails. */
    const refined = (drawing: Drawing) =>
      Stream.fromEffect(
        Effect.delay(inOneGo(drawing), patience.rest).pipe(
          Effect.map((frame) => Result.succeed(frame)),
        ),
      ).pipe(Stream.catchCause(() => Stream.empty));
    return {
      ...{ id: photo, width, height, lens, shortfall },
      render: atBest,
      setPeople: (found) => client.people({ photo, found }),
      export: (overlays, options) =>
        client.export({ photo, overlays, options }),
      frames: (drawings, { onDrawn = () => Effect.void } = {}) =>
        inTwoGoes(drawings, {
          refined,
          quick: (drawing) => {
            const asked = quickOf(drawing);
            return inTime(
              asked,
              render(asked).pipe(Effect.retry(afterGpuLoss(patience.again))),
              patience,
            ).pipe(Effect.result, Effect.tap(onDrawn(drawing)));
          },
        }),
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
  static readonly make = (patience: DrawingPatience = usualPatience) =>
    Effect.map(newClient, (client) =>
      PhotoEngine.of({
        gpu: client.gpu(),
        tryEffect: (effect) => client.tryEffect({ effect }),
        open: openPhoto(client, patience),
        edit: editPhoto(client),
      }),
    );

  /** The engine in a worker of its own, stopped when the layer is. */
  static readonly layer = (
    spawn: () => Worker | MessagePort,
    patience?: DrawingPatience,
  ) =>
    // Built anew each time: layers are shared by identity, workers must not be.
    Layer.effect(PhotoEngine, PhotoEngine.make(patience)).pipe(
      Layer.provide(
        // One worker owns the GPU and the files, and answers in any order.
        RpcClient.layerProtocolWorker({ size: 1, concurrency: Infinity }),
      ),
      Layer.provide(BrowserWorker.layer(spawn)),
    );
}
