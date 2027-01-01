import type { Duration } from "effect";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { request } from "node:http";
import { platform, tmpdir } from "node:os";
import { join } from "node:path";
import { NodeServices } from "@effect/platform-node";
import {
  KeyAccess,
  KeyOwner,
  localKeyPath,
  LocalKeyRpcs,
} from "@shikanime-studio/accounts-sdk/local-key";
import {
  programsAddress,
  programsClient,
  programsScope,
} from "@shikanime-studio/sdk/assistants";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { ConfigProvider, Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterEach, assert, beforeEach, describe, expect, it } from "vitest";
import { LocalKey } from "./local-key";

/** Signing in from a program, with a browser and Accounts stood in for. */

const accountsSite = "https://accounts.test";
const page = "https://fade.test/settings?section=assistant";
const key = "0123456789abcdef".repeat(4);

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "studio-key-"));
});
afterEach(() => rmSync(folder, { recursive: true }));

/** Gives `given` for the code "good", and refuses all others. */
const accountsWith = (given: string | null) => {
  const asked: URLSearchParams[] = [];
  const handlers = Layer.merge(
    LocalKeyRpcs.toLayer({
      localAccess: () =>
        Effect.succeed(
          given === null
            ? { _tag: "NoProgram" }
            : { _tag: "Allowed", key: given },
        ),
    }),
    Layer.succeed(KeyAccess, (call, { headers }) =>
      Effect.provideService(call, KeyOwner, {
        person: headers.authorization ?? null,
      }),
    ),
  );
  const send: typeof fetch = async (input, init) => {
    const question = new Request(input, init);
    if (new URL(question.url).pathname.startsWith(localKeyPath)) {
      return answerRpc(LocalKeyRpcs, handlers, question);
    }
    const body = new URLSearchParams(await question.text());
    asked.push(body);
    return body.get("code") === "good"
      ? Response.json({
          ...{ access_token: "t", expires_in: 600, refresh_token: "r" },
        })
      : Response.json({ error: "invalid_grant" }, { status: 400 });
  };
  return { asked, send };
};

const withKey = <A, E>(
  send: typeof fetch,
  use: (own: LocalKey["Service"]) => Effect.Effect<A, E>,
  signIn: Duration.Input = "10 seconds",
) =>
  Effect.flatMap(LocalKey, use).pipe(
    Effect.provide(
      LocalKey.layer({
        ...{ accountsSite, signIn, accounts: "1 second", isOpening: false },
        margin: "30 seconds",
      }),
    ),
    Effect.provide(NodeServices.layer),
    Effect.provideService(FetchHttpClient.Fetch, send),
    Effect.provideService(
      ConfigProvider.ConfigProvider,
      ConfigProvider.fromUnknown({ XDG_CONFIG_HOME: folder }),
    ),
    Effect.runPromise,
  );

const open = (address: string | URL) =>
  Effect.promise(() => fetch(address, { redirect: "manual" }));

/** Opens the link, and gives what Accounts is asked for. */
const ask = Effect.fnUntraced(function* (link: string) {
  const answer = yield* open(link);
  return new URL(answer.headers.get("location") ?? "");
});

/** The way back with an answer of Accounts. */
const backWith = (asked: URL, answer: Record<string, string>) => {
  const back = new URL(asked.searchParams.get("redirect_uri") ?? "");
  back.search = new URLSearchParams({
    state: asked.searchParams.get("state") ?? "",
    ...answer,
  }).toString();
  return back;
};

describe("signing in from a program", () => {
  it("keeps the key for every program, and leads on to the app", async () => {
    const { asked, send } = accountsWith(key);
    await withKey(send, ({ kept, signIn }) =>
      Effect.gen(function* () {
        expect(yield* kept).toBeNull();
        const link = yield* signIn(page);
        // However often it is asked for, there is one page.
        expect(yield* signIn(page)).toBe(link);

        const question = yield* ask(link);
        expect(question.origin).toBe(accountsSite);
        expect(Object.fromEntries(question.searchParams)).toMatchObject({
          client_id: programsClient,
          scope: `${programsScope} offline_access`,
          resource: programsAddress(accountsSite),
          code_challenge_method: "S256",
        });
        const done = yield* open(backWith(question, { code: "good" }));
        expect(done.headers.get("location")).toBe(page);
        expect(yield* kept).toBe(key);
      }),
    );
    // It proves that it is the one who began.
    expect(asked[0]?.get("code_verifier")?.length).toBeGreaterThan(42);

    const file = join(folder, "shikanime-studio", "sign-in.json");
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({
      ...{ key, renewal: "r" },
    });
    if (platform() !== "win32") expect(statSync(file).mode & 0o077).toBe(0);
    // Another program has it from the start, and without a connection.
    const offline = () => Promise.reject(new TypeError("offline"));
    expect(await withKey(offline, ({ kept }) => kept)).toBe(key);
  });

  it("takes no answer that it did not ask for", async () => {
    const { asked, send } = accountsWith(key);
    await withKey(send, ({ kept, signIn }) =>
      Effect.gen(function* () {
        const question = yield* ask(yield* signIn(page));
        yield* Effect.promise(() =>
          fc.assert(
            fc.asyncProperty(fc.string(), async (state) => {
              const back = backWith(question, { code: "good", state });
              expect((await fetch(back)).status).toBe(404);
            }),
            { numRuns: 20 },
          ),
        );
        // A website whose name was made to lead here.
        const back = backWith(question, { code: "good" });
        const status = yield* Effect.promise(
          () =>
            new Promise((resolve, reject) => {
              request(back, { headers: { host: "example.com" } }, (answer) => {
                answer.resume();
                resolve(answer.statusCode);
              })
                .on("error", reject)
                .end();
            }),
        );
        expect(status).toBe(404);
        expect(yield* kept).toBeNull();
      }),
    );
    expect(asked).toEqual([]);
  });

  it("keeps nothing after a no, and can be asked again", async () => {
    const { send } = accountsWith(key);
    await withKey(send, ({ kept, signIn }) =>
      Effect.gen(function* () {
        const link = yield* signIn(page);
        const question = yield* ask(link);
        const refused = yield* open(
          backWith(question, { error: "access_denied" }),
        );
        expect(refused.headers.get("location")).toBe(page);
        expect(yield* kept).toBeNull();

        yield* Effect.sleep("50 millis");
        const next = yield* signIn(page);
        expect(next).not.toBe(link);
        yield* open(backWith(yield* ask(next), { code: "good" }));
        expect(yield* kept).toBe(key);
      }),
    );
  });

  it("says so when Accounts gives nothing", async () => {
    for (const [given, code] of [
      [key, "bad"],
      [null, "good"],
    ] as const) {
      await withKey(accountsWith(given).send, ({ kept, signIn }) =>
        Effect.gen(function* () {
          const question = yield* ask(yield* signIn(page));
          const failed = yield* open(backWith(question, { code }));
          expect(failed.headers.get("location")).toBe(
            `${accountsSite}/sign-in-failed`,
          );
          expect(yield* kept).toBeNull();
        }),
      );
    }
  });

  it("stops listening when nobody comes", async () => {
    const { send } = accountsWith(key);
    await withKey(
      send,
      ({ signIn }) =>
        Effect.gen(function* () {
          const link = yield* signIn(page);
          yield* Effect.sleep("300 millis");
          const answer = yield* Effect.promise(() =>
            fetch(link, { redirect: "manual" }).catch(() => null),
          );
          assert(answer === null);
        }),
      "100 millis",
    );
  });
});
