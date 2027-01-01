import type { AccountsOptions } from "./accounts";
import type { Kept } from "./key-file";
import { createServer } from "node:http";
import { NodeHttpServer } from "@effect/platform-node";
import {
  localKeyPath,
  LocalKeyRpcs,
} from "@shikanime-studio/accounts-sdk/local-key";
import { askApp } from "@shikanime-studio/sdk/ask";
import {
  programsAddress,
  programsClient,
  programsScope,
} from "@shikanime-studio/sdk/assistants";
import { Digest } from "@shikanime-studio/std";
import { Deferred, Effect, Schema } from "effect";
import { Base64Url } from "effect/encoding";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import { passFor } from "./accounts";

/**
 * Signing in with Accounts from a program, as RFC 8252 says: in the browser of
 * the user, who is sent back to a port that only this computer reaches.
 */

/** Accounts gave nothing to keep, or said nothing that can be read. */
export class NotSignedIn extends Schema.TaggedError<NotSignedIn>()(
  "NotSignedIn",
  {
    cause: Schema.Defect(),
  },
) {}

export interface SignInOptions extends AccountsOptions {
  /** Where the user goes on afterwards, asked when they are done. */
  readonly then: () => string;
  /** Keeps what Accounts gave. */
  readonly keep: (kept: Kept) => Effect.Effect<void>;
}

const randomText = Effect.sync(() =>
  Base64Url.encode(crypto.getRandomValues(new Uint8Array(32))),
);

/** What only this sign-in knows, and where its answer goes. */
interface Attempt {
  readonly state: string;
  readonly verifier: string;
  readonly site: string;
}

const backOf = ({ site }: Attempt) => `${site}/callback`;

/** Where Accounts asks the user for a yes. */
const askingPage = Effect.fnUntraced(function* (
  { accountsSite }: AccountsOptions,
  attempt: Attempt,
) {
  const query = new URLSearchParams({
    client_id: programsClient,
    redirect_uri: backOf(attempt),
    response_type: "code",
    code_challenge: Base64Url.encode(yield* Digest.sha256(attempt.verifier)),
    code_challenge_method: "S256",
    state: attempt.state,
    scope: `${programsScope} offline_access`,
    resource: programsAddress(accountsSite),
  });
  return `${accountsSite}/api/auth/oauth2/authorize?${query.toString()}`;
});

/** What a program keeps of a sign-in, for a code. */
const keptFor = (options: AccountsOptions, attempt: Attempt, code: string) =>
  Effect.gen(function* () {
    const { accountsSite, accounts: within } = options;
    const { token, renewal } = yield* passFor(options, {
      grant_type: "authorization_code",
      redirect_uri: backOf(attempt),
      code_verifier: attempt.verifier,
      code,
    });
    const access = yield* askApp(
      LocalKeyRpcs,
      { url: `${accountsSite}${localKeyPath}`, token, within },
      (accounts) => accounts.localAccess(),
    );
    if (access._tag !== "Allowed") return yield* Effect.fail(access);
    return { key: access.key, renewal };
  }).pipe(Effect.mapError((cause) => new NotSignedIn({ cause })));

/** Takes the user back from Accounts, with a yes or a no. */
const finish = Effect.fnUntraced(
  function* (options: SignInOptions, attempt: Attempt, code: string | null) {
    if (code !== null) {
      yield* options.keep(yield* keptFor(options, attempt, code));
    }
    return options.then();
  },
  (effect, { accountsSite }) =>
    Effect.catchTag(effect, "NotSignedIn", (error) =>
      Effect.as(
        Effect.logWarning("Nobody was signed in:", error),
        `${accountsSite}/sign-in-failed`,
      ),
    ),
);

const nothing = HttpServerResponse.empty({ status: 404 });

/** Answers the browser of the user, and nothing else on this computer. */
const answer = (
  options: SignInOptions,
  attempt: Attempt,
  done: Deferred.Deferred<void>,
) =>
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const { host, pathname, searchParams } = new URL(
      request.url,
      `http://${request.headers.host ?? "nowhere"}`,
    );
    // A website can have its own name lead here, and would read the answer.
    if (`http://${host}` !== attempt.site || request.method !== "GET") {
      return nothing;
    }
    if (pathname === "/") {
      return HttpServerResponse.redirect(yield* askingPage(options, attempt));
    }
    if (
      pathname !== "/callback" ||
      searchParams.get("state") !== attempt.state
    ) {
      return nothing;
    }
    const page = yield* finish(options, attempt, searchParams.get("code"));
    yield* Deferred.succeed(done, undefined);
    return HttpServerResponse.redirect(page);
  });

/**
 * Listens for one sign-in. Gives the link to start it with, and what ends when
 * the user is back. It stops listening with its scope.
 */
export const listenForSignIn = Effect.fnUntraced(function* (
  options: SignInOptions,
) {
  const server = yield* NodeHttpServer.make(() => createServer(), {
    host: "127.0.0.1",
    port: 0,
  });
  const port = "port" in server.address ? server.address.port : 0;
  const attempt: Attempt = {
    state: yield* randomText,
    verifier: yield* randomText,
    site: `http://127.0.0.1:${port}`,
  };
  const done = yield* Deferred.make<void>();
  yield* server.serve(
    // A browser would keep the connection, and the end would wait for it.
    Effect.map(
      answer(options, attempt, done),
      HttpServerResponse.setHeader("connection", "close"),
    ),
  );
  return { link: `${attempt.site}/`, done: Deferred.await(done) };
});
