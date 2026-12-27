import type { AsyncResult } from "effect/reactivity/AsyncResult";
import type { StudioUser } from "./session";
import { Data, Effect } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { studioUserOf } from "./session";

export class SignInFailed extends Data.TaggedError("SignInFailed") {}
export class SignOutFailed extends Data.TaggedError("SignOutFailed") {}

/** How the pages of an app know who is there, and let them in and out. */
export interface StudioSession {
  /** Who is signed in, or null. It stays unknown on the server. */
  readonly userAtom: Atom.Atom<AsyncResult<StudioUser | null, unknown>>;
  /** Leaves for the page where they sign in, and comes back to `returnTo`. */
  readonly signIn: (returnTo: string) => Effect.Effect<void, SignInFailed>;
  readonly signOut: Effect.Effect<void, SignOutFailed>;
}

/** The part of a Better Auth client that every app uses the same way. */
export interface AuthClient<
  Data extends { user: Parameters<typeof studioUserOf>[0] },
> {
  getSession: () => Promise<{ data: Data | null; error: unknown }>;
  signIn: {
    social: (asked: {
      provider: "accounts";
      callbackURL: string;
    }) => Promise<{ error: unknown }>;
  };
  signOut: () => Promise<{ error: unknown }>;
}

/** The session of an app that has a Better Auth server of its own. */
export function studioSession<
  Data extends { user: Parameters<typeof studioUserOf>[0] },
>(
  client: AuthClient<Data>,
  {
    forget = () => {},
  }: {
    /** Drops what the app keeps of them in the browser. */
    forget?: () => void;
  } = {},
) {
  // Better Auth resolves with the error of an answer, and rejects without one.
  const ask = <A extends { error: unknown }, E>(
    call: () => Promise<A>,
    failure: () => E,
  ) =>
    Effect.tryPromise({ try: call, catch: failure }).pipe(
      Effect.filterOrFail((answer) => !answer.error, failure),
    );

  /** The session as this app's Better Auth has it, or null. */
  const session = ask(
    () => client.getSession(),
    () => null,
  ).pipe(
    Effect.map(({ data }) => data),
    Effect.orElseSucceed(() => null),
  );
  // Only the browser has the cookies. The server leaves it unknown.
  const sessionAtom = Atom.make(
    typeof window === "undefined" ? Effect.never : session,
  );

  return {
    sessionAtom,
    userAtom: Atom.mapResult(sessionAtom, (data) =>
      data ? studioUserOf(data.user) : null,
    ),
    /** Asked anew, for what decides where to go. In the browser only. */
    isSignedIn: () =>
      Effect.runPromise(Effect.map(session, (data) => data !== null)),
    signIn: (returnTo: string) =>
      Effect.asVoid(
        ask(
          () =>
            client.signIn.social({
              provider: "accounts",
              callbackURL: returnTo,
            }),
          () => new SignInFailed(),
        ),
      ),
    signOut: ask(
      () => client.signOut(),
      () => new SignOutFailed(),
    ).pipe(
      Effect.andThen(
        Effect.sync(() => {
          forget();
          // Loads the app again on purpose: nothing read for them stays.
          window.location.assign("/");
        }),
      ),
    ),
  };
}

const plainPath = /^\/(?!\/)[\w\-./]*$/;

/** Better Auth refuses to come back to an address with anything unusual. */
export const returnPath = (pathname: string): string =>
  plainPath.test(pathname) ? pathname : "/";
