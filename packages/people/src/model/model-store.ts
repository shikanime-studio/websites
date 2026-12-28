import type { Model } from "./models";
import { Effect } from "effect";
import { Hex } from "effect/encoding";
import { ModelUnavailable } from "../errors";

/**
 * Models are large, and never change: each is downloaded once and then kept by
 * the browser, so that it is there without a network too. Nothing is used that
 * is not byte for byte the model that was asked for, wherever it comes from.
 */

const CacheName = "models";

/** What a store of files does, as `caches` in a browser. */
export type ModelCache = Pick<Cache, "match" | "put">;

const sha256Of = (bytes: ArrayBuffer) =>
  Effect.map(
    Effect.promise(() => crypto.subtle.digest("SHA-256", bytes)),
    (digest) => Hex.encode(new Uint8Array(digest)),
  );

/** Keeps models where the browser lets it. A private window may not. */
export const browserCache: Effect.Effect<ModelCache | null> = Effect.tryPromise(
  () => caches.open(CacheName),
).pipe(Effect.orElseSucceed(() => null));

export const loadModel = Effect.fnUntraced(function* (
  { sha256 }: Model,
  url: string,
  cache: ModelCache | null,
  download: (url: string) => Promise<Response> = (from) => fetch(from),
): Effect.fn.Return<Uint8Array, ModelUnavailable> {
  const isWhole = (bytes: ArrayBuffer) =>
    Effect.map(sha256Of(bytes), (hash) => hash === sha256);

  if (cache) {
    const kept = yield* Effect.tryPromise(async () =>
      (await cache.match(url))?.arrayBuffer(),
    ).pipe(Effect.orElseSucceed(() => undefined));
    if (kept && (yield* isWhole(kept))) return new Uint8Array(kept);
  }
  const response = yield* Effect.tryPromise({
    try: () => download(url),
    catch: () => new ModelUnavailable({ reason: "offline" }),
  });
  if (!response.ok) return yield* new ModelUnavailable({ reason: "missing" });
  const bytes = yield* Effect.tryPromise({
    try: () => response.arrayBuffer(),
    catch: () => new ModelUnavailable({ reason: "offline" }),
  });
  if (!(yield* isWhole(bytes))) {
    return yield* new ModelUnavailable({ reason: "damaged" });
  }
  if (cache) {
    // Without room for it, it is downloaded again the next time.
    yield* Effect.ignore(
      Effect.tryPromise(() => cache.put(url, new Response(bytes.slice(0)))),
    );
  }
  return new Uint8Array(bytes);
});
