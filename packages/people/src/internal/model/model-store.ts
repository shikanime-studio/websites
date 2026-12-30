import type { Model } from "../../model";
import { Context, Effect, Layer, Option } from "effect";
import { Hex } from "effect/encoding";
import { FetchHttpClient, HttpClient, HttpClientResponse } from "effect/http";
import { ModelUnavailable } from "../../people-error";
import * as ModelCache from "./model-cache";

/**
 * Models are large, and never change: each is downloaded once and then kept by
 * the browser, so that it is there without a network too. Nothing is used that
 * is not byte for byte the model that was asked for, wherever it comes from.
 */
export class ModelStore extends Context.Service<
  ModelStore,
  {
    readonly load: (
      model: Model,
    ) => Effect.Effect<Uint8Array<ArrayBuffer>, ModelUnavailable>;
  }
>()("@shikanime-studio/people/ModelStore") {}

const sha256Of = (bytes: Uint8Array<ArrayBuffer>) =>
  Effect.map(
    Effect.promise(() => crypto.subtle.digest("SHA-256", bytes)),
    (digest) => Hex.encode(new Uint8Array(digest)),
  );

const unavailable = (reason: ModelUnavailable["reason"]) => () =>
  new ModelUnavailable({ reason });

export const make = Effect.fnUntraced(function* (options: {
  /** At which address a model is, by its id. */
  readonly modelUrl: (id: string) => string;
}) {
  const cache = yield* ModelCache.ModelCache;
  const http = yield* HttpClient.HttpClient;

  const download = Effect.fnUntraced(function* (url: string) {
    const response = yield* Effect.mapError(
      http.get(url),
      unavailable("offline"),
    );
    yield* Effect.mapError(
      HttpClientResponse.filterStatusOk(response),
      unavailable("missing"),
    );
    const bytes = yield* Effect.mapError(
      response.arrayBuffer,
      unavailable("offline"),
    );
    return new Uint8Array(bytes);
  });

  return ModelStore.of({
    load: Effect.fn("ModelStore.load")(function* ({ id, sha256 }) {
      const url = options.modelUrl(id);
      const isWhole = (bytes: Uint8Array<ArrayBuffer>) =>
        Effect.map(sha256Of(bytes), (hash) => hash === sha256);

      const kept = yield* cache.find(url);
      if (Option.isSome(kept) && (yield* isWhole(kept.value)))
        return kept.value;
      const bytes = yield* download(url);
      if (!(yield* isWhole(bytes)))
        return yield* new ModelUnavailable({ reason: "damaged" });
      yield* cache.keep(url, bytes);
      return bytes;
    }),
  });
});

export const layer = (options: Parameters<typeof make>[0]) =>
  Layer.effect(ModelStore, make(options));

/** Downloads with `fetch`, and keeps models in the browser. */
export const layerBrowser = (
  options: Parameters<typeof make>[0],
): Layer.Layer<ModelStore> =>
  layer(options).pipe(
    Layer.provide(ModelCache.layerBrowser),
    Layer.provide(FetchHttpClient.layer),
  );
