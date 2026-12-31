import type { LetGoPolicy } from "../policy";
import type { Keep } from "./keeping";
import { layer } from "@shikanime-studio/boites-sdk/boxes";
import { accessOfCaller } from "@shikanime-studio/foundation/access/of-caller";
import { ownToken } from "@shikanime-studio/sdk/own-token";
import { ownScopes } from "@shikanime-studio/sdk/scopes";
import { Unavailable } from "@shikanime-studio/vfs";
import { Effect, Layer } from "effect";
import { accounts } from "../../schema";
import { createAuth } from "../auth";
import { BOITES_SITE } from "../config";
import { createD1Database } from "../db";
import { accountsClient } from "../secrets";
import { letGoOf } from "./keeping";

/** Boites, asked by the server of Transfert. */

/** In the name of who is signed in, for their own files. */
export const boitesOfCaller = Layer.unwrap(
  Effect.map(
    Effect.suspend(() =>
      accessOfCaller(
        { auth: createAuth, db: createD1Database, accounts },
        "files",
      ),
    ),
    ({ token }) =>
      layer({
        site: BOITES_SITE,
        token: Effect.succeed(token),
        isTraced: true,
      }),
  ),
);

const own = ownToken({
  accounts: accountsClient,
  scope: ownScopes.boxes,
  site: BOITES_SITE,
});

/** In the name of Transfert itself, for what Boites keeps for it. */
export const ownBoites = layer({
  site: BOITES_SITE,
  // The client takes a defect for a lack of network.
  token: Effect.orDie(own.get),
  isTraced: true,
});

/** Has Boites forget what it kept, if it answers in time. */
export const letGo = (
  keep: Keep,
  { letGoWithin }: Pick<LetGoPolicy, "letGoWithin">,
) =>
  letGoOf(keep).pipe(
    Effect.provide(ownBoites),
    // The token may be one that Accounts no longer takes.
    Effect.tapError(() => own.forget),
    Effect.timeoutOrElse({
      duration: letGoWithin,
      orElse: () =>
        Effect.fail(new Unavailable({ message: "Boites took too long." })),
    }),
    Effect.scoped,
  );
