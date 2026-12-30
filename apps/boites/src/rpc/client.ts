import { clientOf } from "@shikanime-studio/boites-sdk/boxes";
import { BoitesRpcs } from "@shikanime-studio/boites-sdk/contract";
import { Effect } from "effect";
import { SITE } from "../lib/config";

/** Its own page shows a cookie, and no token. */
export const self = { site: SITE, token: Effect.succeed(null) };

const connect = clientOf(BoitesRpcs, self);

/** For what a `Vfs` does not have. It is asked once, and now or not at all. */
export const askBoites = <A, E>(
  use: (server: Effect.Success<typeof connect>) => Effect.Effect<A, E>,
) => Effect.scoped(Effect.flatMap(connect, use));
