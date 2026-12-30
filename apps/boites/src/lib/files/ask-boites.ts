import { boitesApi } from "@shikanime-studio/vfs/boites";
import { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import { SITE } from "../config";

/** Its own page shows a cookie, and no token. */
export const self = { url: SITE, token: Effect.succeed(null) };

type Api = Effect.Success<ReturnType<typeof boitesApi>>;

/** For what a `Vfs` does not have. It is asked once, and now or not at all. */
export const askBoites = <A, E>(use: (api: Api) => Effect.Effect<A, E>) =>
  Effect.flatMap(boitesApi(self), use).pipe(
    Effect.scoped,
    Effect.provide(FetchHttpClient.layer),
  );
