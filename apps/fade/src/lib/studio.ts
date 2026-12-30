import type { StudioSession } from "@shikanime-studio/app/auth/client";
import type { StudioUser } from "@shikanime-studio/app/auth/session";
import { knownUser, SessionFailure } from "@shikanime-studio/app/auth/client";
import { StudioUserSchema } from "@shikanime-studio/app/auth/session";
import * as Copies from "@shikanime-studio/app/copies";
import { Effect, Schema } from "effect";

const SessionResponseSchema = Schema.Struct({
  user: Schema.NullOr(StudioUserSchema),
});

const known = knownUser({
  copies: Copies.device,
  ask: Effect.tryPromise(async (signal) => {
    const response = await fetch("/api/studio/session", { signal });
    if (!response.ok) throw new Error("There was no answer.");
    const body: unknown = await response.json();
    return Schema.decodeUnknownSync(SessionResponseSchema)(body).user;
  }),
  userOf: (user: StudioUser) => user,
});

export const signInPage = "/api/studio/login";

/**
 * Fade asks the Accounts Center through its own Worker, and works without an
 * account too: then there is no one.
 */
export const session: StudioSession = {
  userAtom: known.userAtom,
  isSignedIn: known.isSignedIn,
  whoAsks: Effect.mapError(
    known.whoAsks,
    () => new SessionFailure({ answer: null }),
  ),
  // Edits are files, and stay on the device when someone signs out.
  unsent: Effect.succeed(0),
  signIn: () =>
    Effect.try({
      try: () => {
        window.location.assign(signInPage);
      },
      catch: () => new SessionFailure({ answer: null }),
    }),
  // The open photo stays as it is.
  quietSignIn: Effect.succeed(`${signInPage}?quietly=true`),
  signOut: Effect.tryPromise({
    try: () => fetch("/api/studio/logout", { method: "POST" }),
    catch: () => new SessionFailure({ answer: null }),
  }).pipe(
    Effect.andThen(known.forget),
    Effect.andThen(
      Effect.sync(() => {
        window.location.reload();
      }),
    ),
  ),
};
