import type { Duration } from "effect";
import type { ServeError } from "effect/http/HttpServerError";
import type { TokenOptions } from "./token";
import { Context, Deferred, Effect, Layer, Semaphore } from "effect";
import { openBrowser } from "./browser";
import { keyFile } from "./key-file";
import { listenForSignIn } from "./sign-in";
import { makeToken } from "./token";

export interface LocalKeyOptions extends TokenOptions {
  /** How long the user may take to sign in. */
  readonly signIn: Duration.Input;
  /** Whether the page opens by itself, and is not only linked to. */
  readonly isOpening: boolean;
}

const makeLocalKey = Effect.fnUntraced(function* ({
  signIn: patience,
  isOpening,
  ...accounts
}: LocalKeyOptions) {
  const file = yield* keyFile;
  const own = yield* Effect.scope;
  const oneByOne = yield* Semaphore.make(1);
  let link: string | null = null;
  let next = "";

  /** Listens until the user is back, or took too long. */
  const listen = Effect.gen(function* () {
    const started = yield* Deferred.make<string, ServeError>();
    yield* Effect.gen(function* () {
      const attempt = yield* listenForSignIn({
        ...accounts,
        keep: file.write,
        then: () => next,
      });
      yield* Deferred.succeed(started, attempt.link);
      yield* Effect.timeoutOption(attempt.done, patience);
      link = null;
    }).pipe(
      Effect.scoped,
      Effect.catch((error) => Deferred.fail(started, error)),
      Effect.forkIn(own),
    );
    return yield* Deferred.await(started);
  });

  return {
    kept: Effect.map(file.read, (kept) => kept?.key ?? null),
    token: yield* makeToken(accounts, file),
    signIn: (then: string) =>
      Effect.gen(function* () {
        next = then;
        if (link !== null) return link;
        link = yield* listen;
        if (isOpening) yield* openBrowser(link);
        return link;
      }).pipe(oneByOne.withPermit),
  };
});

/**
 * What the studio's programs on this computer share with the open tabs of the
 * same person. Accounts gives it to who signs in. For every such program, not
 * only for the one of assistants.
 */
export class LocalKey extends Context.Service<
  LocalKey,
  {
    /** The key of who is signed in, or null. It works offline. */
    readonly kept: Effect.Effect<string | null>;
    /** Lets this program in to the apps online, or null when it can't be. */
    readonly token: Effect.Effect<string | null>;
    /**
     * Opens the page to sign in on, and goes on to `then` afterwards. Gives a
     * link to the same page, for who did not see it open. While one is open,
     * it opens no other.
     */
    readonly signIn: (then: string) => Effect.Effect<string, ServeError>;
  }
>()("@shikanime-studio/mcp/LocalKey") {
  static readonly layer = (options: LocalKeyOptions) =>
    Layer.effect(LocalKey, makeLocalKey(options));
}
