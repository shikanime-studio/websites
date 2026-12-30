import type { Upload } from "../drive/contract";
import type { Contents, NewContents, NewFile } from "../vfs";
import { Effect, Exit, Layer, Stream } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import { RpcClient } from "effect/rpc";
import { PartSize, Root } from "../drive/contract";
import { inParts, ownBytes } from "../parts";
import { asReadError, patiently, unavailable } from "../requests";
import { Vfs } from "../vfs";
import { boxGroup, DriveBox, layerBoxSerialization, RpcPath } from "./contract";

/** Parts of one file on their way at once. */
const Concurrency = 3;

export interface BoitesOptions {
  readonly url: string;
  /**
   * What Accounts gave the app to ask Boites for someone. It is run before each
   * request, so it can renew it. Null when there is none.
   */
  readonly token: Effect.Effect<string | null>;
  /** The box that it is about, instead of someone's drive. */
  readonly box?: string;
}

/** Boites itself, for what a `Vfs` does not have: changes, and what is kept. */
export const boitesApi = ({ url, token }: Omit<BoitesOptions, "box">) =>
  RpcClient.make(boxGroup).pipe(
    Effect.provide(
      RpcClient.layerProtocolHttp({
        url: `${url}${RpcPath}`,
        transformClient: (client) =>
          client.pipe(
            HttpClient.mapRequestEffect((request) =>
              Effect.map(token, (found) =>
                found === null
                  ? request
                  : HttpClientRequest.bearerToken(request, found),
              ),
            ),
            // The headers of a trace would need Boites to allow them.
            HttpClient.transform((answer) =>
              Effect.provideService(
                answer,
                HttpClient.TracerPropagationEnabled,
                false,
              ),
            ),
          ),
      }).pipe(Layer.provide(layerBoxSerialization)),
    ),
  );

/** An answer that makes no sense counts as none. */
const heard = <A, E, R>(request: Effect.Effect<A, E, R>) =>
  Effect.catchDefect(request, (defect) => Effect.fail(unavailable(defect)));
const again = <A, R>(request: Effect.Effect<A, unknown, R>) =>
  patiently(heard(request));
const once = <A, E, R>(request: Effect.Effect<A, E, R>) =>
  Effect.mapError(heard(request), asReadError);

const make = Effect.fnUntraced(function* (options: BoitesOptions) {
  const api = yield* boitesApi(options);
  const { box = DriveBox } = options;

  const upload = <E>(what: Upload, { bytes }: Contents<E>) =>
    Effect.suspend(() => {
      const target = { box, id: crypto.randomUUID() };
      const send = Effect.gen(function* () {
        const begun = yield* again(api.begin({ ...target, what }));
        if (begun.kind === "done") return begun.file;
        const arrived = new Set(begun.arrived);
        yield* inParts(bytes, PartSize).pipe(
          Stream.zipWithIndex,
          Stream.mapEffect(
            ([bytes, part]) =>
              arrived.has(part)
                ? Effect.void
                : again(api.fill({ ...target, part, bytes })),
            { concurrency: Concurrency },
          ),
          Stream.runDrain,
        );
        return yield* again(api.finish(target));
      });
      return Effect.onExit(send, (exit) =>
        Exit.isSuccess(exit)
          ? Effect.void
          : Effect.ignore(heard(api.cancel(target))),
      );
    });

  return Vfs.from({
    abilities: { isShared: true, isOffline: false, isGuarded: true },
    root: Root,
    list: (id) => once(api.list({ box, id })),
    stat: (id) => once(api.stat({ box, id })),
    read: (id, part) =>
      api.read({ box, id, ...part }).pipe(
        Stream.catchDefect((defect) => Stream.fail(unavailable(defect))),
        Stream.map(ownBytes),
        Stream.mapError(asReadError),
      ),
    create: <E>({ folder, name, size, bytes }: NewFile<E>) =>
      upload({ kind: "create", folder, name, size }, { size, bytes }),
    replace: <E>(id: string, { size, bytes, over }: NewContents<E>) =>
      upload(
        { kind: "replace", id, size, ...(over !== undefined && { over }) },
        { size, bytes },
      ),
    makeFolder: (folder, name) =>
      Effect.suspend(() =>
        again(api.makeFolder({ box, id: crypto.randomUUID(), folder, name })),
      ),
    remove: (id) => once(api.remove({ box, id })),
  });
});

/** Someone's files in Boites, for an app that they allowed to keep them. */
export const layerBoites = (options: BoitesOptions): Layer.Layer<Vfs> =>
  Layer.effect(Vfs, make(options)).pipe(Layer.provide(FetchHttpClient.layer));
