import type { ReadError } from "@shikanime-studio/vfs";
import type { Access } from "./contract";
import { askApp } from "@shikanime-studio/sdk/ask";
import { Denied, Unavailable } from "@shikanime-studio/vfs";
import { Clock, Effect, Semaphore } from "effect";
import { BoitesAccessRpcs, boitesPath } from "./contract";

/**
 * What lets this page reach someone's files in Boites. It stays in memory, and
 * Fade's server gives another one when it is old.
 */

/** A request that begins now should not find it expired. */
const Margin = 30_000;

let kept: (Access & { readonly until: number }) | null = null;

const ask = Effect.gen(function* () {
  const now = yield* Clock.currentTimeMillis;
  const access = yield* askApp(
    BoitesAccessRpcs,
    { url: boitesPath, within: "20 seconds" },
    (fade) => fade.access(),
  );
  kept = { ...access, until: now + access.lasts };
  return kept;
}).pipe(
  Effect.tapError(() =>
    Effect.sync(() => {
      kept = null;
    }),
  ),
);

/** Many requests can need it at once, and one of them asks. */
const turn = Semaphore.makeUnsafe(1);

export const boitesAccess = turn.withPermit(
  Effect.gen(function* () {
    const now = yield* Clock.currentTimeMillis;
    return kept !== null && kept.until - Margin > now ? kept : yield* ask;
  }),
);

/** Whether it was there the last time, for what can't wait for an answer. */
export const hasBoitesAccess = (): boolean => kept !== null;

export const forgetBoitesAccess: Effect.Effect<void> = Effect.sync(() => {
  kept = null;
});

const refused = {
  NotAllowed: () => Effect.succeed(null),
  NotSignedIn: () => Effect.succeed(null),
};

/** Null for who gave none. The client takes a defect for a lack of network. */
export const boitesToken: Effect.Effect<string | null> = boitesAccess.pipe(
  Effect.map(({ token }) => token),
  Effect.catchTags(refused),
  Effect.orDie,
);

/** Whose files they are now. */
export const boitesPerson: Effect.Effect<string, ReadError> = boitesAccess.pipe(
  Effect.map(({ person }) => person),
  Effect.catchTags(refused),
  Effect.mapError(({ message }) => new Unavailable({ message })),
  Effect.flatMap((person) =>
    person === null ? Effect.fail(new Denied()) : Effect.succeed(person),
  ),
);
