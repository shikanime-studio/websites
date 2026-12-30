import type { Option } from "effect";
import { Context, Effect, Layer } from "effect";

/** Keeps what was downloaded, if the browser has room for it. */
export class ModelCache extends Context.Service<
  ModelCache,
  {
    readonly find: (
      url: string,
    ) => Effect.Effect<Option.Option<Uint8Array<ArrayBuffer>>>;
    /** Without room for it, it is gone the next time. */
    readonly keep: (
      url: string,
      bytes: Uint8Array<ArrayBuffer>,
    ) => Effect.Effect<void>;
  }
>()("@shikanime-studio/people/ModelCache") {}

/** Keeps nothing. */
export const makeNoop: typeof ModelCache.Service = {
  find: () => Effect.succeedNone,
  keep: () => Effect.void,
};

/** Keeps files in a store of responses, as `caches` in a browser has them. */
export const fromCache = (
  cache: Pick<Cache, "match" | "put">,
): typeof ModelCache.Service => ({
  find: (url) =>
    Effect.tryPromise(() => cache.match(url)).pipe(
      Effect.flatMap(Effect.fromNullishOr),
      Effect.flatMap((kept) => Effect.tryPromise(() => kept.arrayBuffer())),
      Effect.map((bytes) => new Uint8Array(bytes)),
      Effect.option,
    ),
  keep: (url, bytes) =>
    Effect.ignore(
      Effect.tryPromise(() => cache.put(url, new Response(bytes.slice()))),
    ),
});

/** Keeps models where the browser lets it. A private window may not. */
export const layerBrowser: Layer.Layer<ModelCache> = Layer.effect(
  ModelCache,
  Effect.tryPromise(() => caches.open("models")).pipe(
    Effect.map(fromCache),
    Effect.orElseSucceed(() => makeNoop),
  ),
);
