import type { StudioSession } from "@shikanime-studio/app/auth/client";
import { SessionFailure } from "@shikanime-studio/app/auth/client";
import { StudioUserSchema } from "@shikanime-studio/app/auth/session";
import { Effect, Schema } from "effect";
import { make } from "effect/reactivity/Atom";

const SessionResponseSchema = Schema.Struct({
  user: Schema.NullOr(StudioUserSchema),
});

const fetchStudioSession = Effect.tryPromise({
  try: (signal) =>
    fetch("/api/studio/session", { signal }).then(async (response) => {
      if (!response.ok) return null;
      const body: unknown = await response.json();
      return Schema.decodeUnknownSync(SessionResponseSchema)(body).user;
    }),
  catch: () => null,
});

export const signInPage = "/api/studio/login";

/**
 * Fade asks the Accounts Center through its own Worker, and works without an
 * account too: then there is no one.
 */
export const session: StudioSession = {
  userAtom: make(fetchStudioSession),
  isSignedIn: () =>
    Effect.runPromise(
      fetchStudioSession.pipe(
        Effect.map((user) => user !== null),
        Effect.orElseSucceed(() => false),
      ),
    ),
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
    Effect.andThen(
      Effect.sync(() => {
        window.location.reload();
      }),
    ),
  ),
};
