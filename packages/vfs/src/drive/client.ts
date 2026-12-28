import type { ReadError, WriteError } from "../errors";
import type { Contents, NewContents, NewFile } from "../vfs";
import type { Upload } from "./contract";
import { Effect, Exit, Layer, Schedule, Schema, Stream } from "effect";
import { FetchHttpClient, HttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { ReadErrors, Unavailable, WriteErrors } from "../errors";
import { inParts, ownBytes } from "../parts";
import { Vfs } from "../vfs";
import {
  DriveApi,
  NotConnected,
  PartSize,
  ProjectFoldersApi,
  projectPath,
  Root,
} from "./contract";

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
  /** The project whose folder it is about, instead of someone's own drive. */
  readonly project?: string;
}

/**
 * With the cookies of who is signed in, on each request: an app that builds the
 * layer of `fetch` for something else shares that one, which has none.
 */
const asPerson = (client: HttpClient.HttpClient) =>
  HttpClient.transform(client, (answer) =>
    answer.pipe(
      Effect.provideService(FetchHttpClient.RequestInit, {
        credentials: "include",
      }),
      // The headers of a trace would need the drive to allow them.
      Effect.provideService(HttpClient.TracerPropagationEnabled, false),
    ),
  );

const connect = ({ url, project }: DriveOptions) =>
  HttpApiClient.make(DriveApi, {
    baseUrl:
      project === undefined ? url : `${url ?? ""}${projectPath(project)}`,
    transformClient: asPerson,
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
      ).pipe(Stream.map(ownBytes), Stream.mapError(asReadError)),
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

const isKnown = Schema.is(Schema.Union([NotConnected, ...ReadErrors]));

/**
 * The folders of the projects that someone is in, to open with `layerDrive`.
 * `NotConnected` is for who has to allow it first, on the drive's own page.
 */
export const projectFolders = ({ url }: Pick<DriveOptions, "url"> = {}) =>
  HttpApiClient.make(ProjectFoldersApi, {
    baseUrl: url,
    transformClient: asPerson,
  }).pipe(
    Effect.flatMap((api) => api.folders()),
    Effect.mapError((error) => (isKnown(error) ? error : unavailable(error))),
    Effect.provide(layerDriveNetwork),
  );
