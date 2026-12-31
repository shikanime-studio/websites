import type { StudioUser } from "@shikanime-studio/sdk/session";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import type * as Atom from "effect/reactivity/Atom";
import type { AuthError } from "../auth-words";
import * as Copies from "@shikanime-studio/sdk/copies";
import { studioUserOf } from "@shikanime-studio/sdk/session";
import { capacityIn } from "@shikanime-studio/std/out-of-capacity";
import { Effect, Option, Schema } from "effect";
import { AuthErrorSchema } from "../auth-words";
import { signInFailedPage } from "../failure-code";
import * as Outbox from "../outbox";
import { knownUser } from "./known-user";

/**
 * Why someone could not get in or out: what Better Auth answered, or null when
 * it could not be reached.
 */
export class SessionFailure extends Schema.TaggedError<SessionFailure>()(
  "SessionFailure",
  { answer: Schema.NullOr(AuthErrorSchema) },
) {}

const readAnswer = Schema.decodeUnknownOption(AuthErrorSchema);

/** An answer that can't be read is one that says nothing. */
const failureOf = (answer: unknown) => {
  const { message } = capacityIn(answer, Date.now()) ?? {};
  return new SessionFailure({
    answer:
      message === undefined
        ? Option.getOrElse(readAnswer(answer), () => ({}))
        : { message },
  });
};

/** How the pages of an app know who is there, and let them in and out. */
export interface StudioSession {
  /** Who is signed in, or null. It stays unknown on the server. */
  readonly userAtom: Atom.Atom<AsyncResult<StudioUser | null, unknown>>;
  /** Leaves for the page where they sign in, and comes back to `returnTo`. */
  readonly signIn: (returnTo: string) => Effect.Effect<void, SessionFailure>;
  /**
   * Asked anew, for what decides where to go. In the browser only. Out of reach
   * of the server, it goes by who was signed in last.
   */
  readonly isSignedIn: () => Promise<boolean>;
  /**
   * The address that signs in who Accounts knows, without leaving the page. It
   * ends on a small page of the app.
   */
  readonly quietSignIn: Effect.Effect<string, SessionFailure>;
  readonly signOut: Effect.Effect<void, SessionFailure>;
  /** Who the server says is asking, or null. */
  readonly whoAsks: Effect.Effect<string | null, SessionFailure>;
  /** How many of their changes would be lost by signing out. */
  readonly unsent: Effect.Effect<number>;
}

const Started = Schema.Struct({ url: Schema.String });

/** The part of a Better Auth client that every app uses the same way. */
export interface AuthClient<
  Data extends { user: Parameters<typeof studioUserOf>[0] },
> {
  getSession: () => Promise<{ data: Data | null; error: AuthError | null }>;
  signIn: {
    social: (asked: {
      provider: "accounts";
      callbackURL: string;
      disableRedirect?: boolean;
    }) => Promise<{ data: unknown; error: AuthError | null }>;
  };
  signOut: () => Promise<{ error: AuthError | null }>;
}

// Better Auth resolves with the error of an answer, and rejects without one.
const ask = <A extends { error: AuthError | null }>(call: () => Promise<A>) =>
  Effect.tryPromise({
    try: call,
    catch: () => new SessionFailure({ answer: null }),
  }).pipe(
    Effect.filterOrFail(
      ({ error }) => !error,
      ({ error }) => failureOf(error),
    ),
  );

/** The ways in: on the page of Accounts, or without leaving this one. */
const signInsOf = ({ signIn }: Pick<AuthClient<never>, "signIn">) => ({
  signIn: (returnTo: string) =>
    Effect.asVoid(
      ask(() => signIn.social({ provider: "accounts", callbackURL: returnTo })),
    ),
  quietSignIn: ask(() =>
    signIn.social({
      provider: "accounts",
      callbackURL: "/api/auth/ok",
      disableRedirect: true,
    }),
  ).pipe(
    Effect.flatMap(({ data }) => Schema.decodeUnknownEffect(Started)(data)),
    Effect.mapBoth({
      onFailure: (error) =>
        error instanceof SessionFailure
          ? error
          : new SessionFailure({ answer: null }),
      onSuccess: ({ url }) => url,
    }),
  ),
});

/** Loads the app again on purpose: nothing read for them stays. */
const startOver = Effect.sync(() => {
  window.location.assign("/");
});

/** The session of an app that has a Better Auth server of its own. */
export function studioSession<
  Data extends { user: Parameters<typeof studioUserOf>[0] },
>(
  client: AuthClient<Data>,
  {
    forget = () => {},
    copies = Copies.device,
    changesOf = Outbox.ownedBy,
  }: {
    /** Drops what the app keeps of them in the browser. */
    forget?: () => void;
    /** What is kept on the device, which belongs to who is signed in. */
    copies?: Copies.Copies;
    /** What someone changed, and the server has not taken yet. */
    changesOf?: typeof Outbox.ownedBy;
  } = {},
) {
  const known = knownUser({
    copies,
    ask: Effect.map(
      ask(() => client.getSession()),
      ({ data }) => data,
    ),
    userOf: (data: Data) => studioUserOf(data.user),
  });

  return {
    /** The session as this app's Better Auth has it, or null. */
    sessionAtom: known.sessionAtom,
    userAtom: known.userAtom,
    isSignedIn: known.isSignedIn,
    ...signInsOf(client),
    whoAsks: known.whoAsks,
    unsent: Effect.flatMap(known.last, (user) =>
      user ? changesOf(user.id).count : Effect.succeed(0),
    ),
    signOut: ask(() => client.signOut()).pipe(
      Effect.andThen(known.last),
      Effect.flatMap((user) =>
        user ? changesOf(user.id).forget : Effect.void,
      ),
      Effect.andThen(known.forget),
      Effect.andThen(Effect.sync(forget)),
      Effect.andThen(startOver),
    ),
  };
}

const plainSearch = /^\?[^\\]*$/;
const plainPath = /^\/(?!\/)[\w\-./]*$/;

/**
 * The page they are on, with what its address asks of it, such as a filter.
 * Better Auth refuses to come back to an address with anything unusual, and
 * the page of a sign-in that failed is wrong once one works.
 */
export const returnPath = ({
  pathname,
  search,
}: Pick<Location, "pathname" | "search">): string =>
  plainPath.test(pathname) && pathname !== signInFailedPage
    ? `${pathname}${plainSearch.test(search) ? search : ""}`
    : "/";
