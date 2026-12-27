import type { ReadError, WriteError } from "../errors";
import type { Contents, NewContents, NewFile } from "../vfs";
import type { Upload } from "./contract";
import { Effect, Exit, Layer, Schedule, Schema, Stream } from "effect";
import { FetchHttpClient, HttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { ReadErrors, Unavailable, WriteErrors } from "../errors";
import { inParts } from "../parts";
import { Vfs } from "../vfs";
import { DriveApi, PartSize, Root } from "./contract";

type Bytes = Uint8Array<ArrayBuffer>;

const isWriteError = Schema.is(Schema.Union(WriteErrors));
const isReadError = Schema.is(Schema.Union(ReadErrors));

/** What is not an answer of the drive is a drive that did not answer. */
const unavailable = (cause: unknown) =>
  new Unavailable({ message: String(cause) });
const asWriteError = (cause: unknown): WriteError =>
  isWriteError(cause) ? cause : unavailable(cause);
const asReadError = (cause: unknown): ReadError =>
  isReadError(cause) ? cause : unavailable(cause);

/** Again after 0.5, 1, 2 and 4 seconds, for a network that comes and goes. */
const Patience = Schedule.exponential("500 millis");
const Retries = 4;
/** For what does no harm when it is done twice. */
const patiently = <A, R>(request: Effect.Effect<A, unknown, R>) =>
  request.pipe(
    Effect.mapError(asWriteError),
    Effect.retry({
      schedule: Patience,
      times: Retries,
      while: ({ _tag }) => _tag === "Unavailable",
    }),
  );
/** Parts of one file on their way at once. */
const Concurrency = 3;

export interface DriveOptions {
  /** Where the drive is. This site, unless said otherwise. */
  readonly url?: string;
}

const connect = ({ url }: DriveOptions) =>
  HttpApiClient.make(DriveApi, {
    baseUrl: url,
    // The headers of a trace would need the drive to allow them.
    transformClient: HttpClient.transform((answer) =>
      Effect.provideService(answer, HttpClient.TracerPropagationEnabled, false),
    ),
  });

/** With the cookies of who is signed in. */
export const layerDriveNetwork = Layer.provideMerge(
  FetchHttpClient.layer,
  Layer.succeed(FetchHttpClient.RequestInit, { credentials: "include" }),
);

const make = Effect.fnUntraced(function* (options: DriveOptions) {
  const api = yield* connect(options);

  const upload = <E>(what: Upload, { bytes }: Contents<E>) =>
    Effect.acquireUseRelease(
      Effect.mapError(api.begin({ payload: what }), asWriteError),
      ({ upload: id }) =>
        inParts(bytes, PartSize).pipe(
          Stream.zipWithIndex,
          Stream.mapEffect(
            ([payload, part]) =>
              patiently(api.fill({ params: { id, part }, payload })),
            { concurrency: Concurrency },
          ),
          Stream.runDrain,
          Effect.andThen(patiently(api.finish({ params: { id } }))),
        ),
      ({ upload: id }, exit) =>
        Exit.isSuccess(exit)
          ? Effect.void
          : Effect.ignore(api.cancel({ params: { id } })),
    );

  return Vfs.from({
    abilities: { isShared: true, isOffline: false, isGuarded: true },
    root: Root,
    list: (id) => Effect.mapError(api.list({ params: { id } }), asReadError),
    stat: (id) => Effect.mapError(api.stat({ params: { id } }), asReadError),
    read: (id, part) =>
      Stream.unwrap(
        Effect.mapError(
          api.read({ params: { id }, query: { ...part } }),
          asReadError,
        ),
      ).pipe(
        Stream.map((chunk) => chunk as Bytes),
        Stream.mapError(asReadError),
      ),
    create: <E>({ folder, name, size, bytes }: NewFile<E>) =>
      upload({ kind: "create", folder, name, size }, { size, bytes }),
    replace: <E>(id: string, { size, bytes, over }: NewContents<E>) =>
      upload(
        { kind: "replace", id, size, ...(over !== undefined && { over }) },
        { size, bytes },
      ),
    makeFolder: (id, name) =>
      Effect.mapError(
        api.makeFolder({ params: { id }, payload: { name } }),
        asWriteError,
      ),
    remove: (id) =>
      Effect.mapError(api.remove({ params: { id } }), asReadError),
  });
});

/** The studio's drive, for who is signed in to it in this browser. */
export const layerDrive = (options: DriveOptions = {}): Layer.Layer<Vfs> =>
  Layer.effect(Vfs, make(options)).pipe(Layer.provide(layerDriveNetwork));

/** Bytes used, and how many there can be. `Denied` is who has no drive. */
export const driveUsage = (options: DriveOptions = {}) =>
  Effect.flatMap(connect(options), (api) => api.usage()).pipe(
    Effect.mapError(asReadError),
    Effect.provide(layerDriveNetwork),
  );
