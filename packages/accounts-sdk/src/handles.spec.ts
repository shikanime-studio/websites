// @vitest-environment node
import { AppAway } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Effect, Layer, Option, Redacted } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Handles, HandlesAccess, HandlesRpcs, layer } from "./handles";
import { handlesScope } from "./scopes";

const client = {
  accountsSite: "https://accounts.test",
  clientId: "sorties",
  clientSecret: Effect.succeed(Redacted.make("secret")),
};

const handle = fc.stringMatching(/^[a-z0-9-]{2,48}$/);
const held = fc.uniqueArray(fc.tuple(handle, fc.uuid()), {
  selector: ([handle]) => handle,
  maxLength: 4,
});

/** Accounts, which no longer takes the first `stale` tokens that it gave. */
function accounts(held: ReadonlyArray<readonly [string, string]>, stale = 0) {
  let given = 0;
  const access = Layer.succeed(
    HandlesAccess,
    (call, { headers: { authorization } }) =>
      Number(authorization?.replace("Bearer token-", "")) > stale
        ? call
        : Effect.fail(new NotAuthorized()),
  );
  const handlers = HandlesRpcs.toLayer({
    holderOf: ({ handle }) =>
      Effect.succeed(held.find(([name]) => name === handle)?.[1] ?? null),
    handleOf: ({ person }) =>
      Effect.succeed(held.find(([, holder]) => holder === person)?.[0] ?? null),
  });
  const send: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    if (request.url.includes("/rpc/")) {
      return answerRpc(HandlesRpcs, Layer.merge(handlers, access), request);
    }
    const asked = new URLSearchParams(await request.text());
    expect(asked.get("scope")).toBe(handlesScope);
    given += 1;
    return Response.json({
      access_token: `token-${String(given)}`,
      expires_in: 3600,
    });
  };
  return { send, given: () => given };
}

const run = <A, E>(effect: Effect.Effect<A, E, Handles>, send: typeof fetch) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provide(layer(client)),
      Effect.provideService(FetchHttpClient.Fetch, send),
    ),
  );

describe("handles", () => {
  it("knows who has which one, with one token for all", async () => {
    await fc.assert(
      fc.asyncProperty(held, fc.uuid(), async (held, stranger) => {
        const { send, given } = accounts(held);
        await run(
          Effect.gen(function* () {
            const { holderOf, handleOf } = yield* Handles;
            for (const [handle, person] of held) {
              expect(yield* holderOf(handle)).toEqual(Option.some(person));
              expect(yield* handleOf(person)).toEqual(Option.some(handle));
            }
            expect(yield* handleOf(stranger)).toEqual(Option.none());
          }),
          send,
        );
        expect(given()).toBe(1);
      }),
      { numRuns: 20 },
    );
  });

  it("asks once more with a new token, and is away after that", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.integer({ min: 0, max: 3 }),
        async (person, stale) => {
          const { send, given } = accounts([], stale);
          const answer = await run(
            Effect.flatMap(Handles, ({ handleOf }) =>
              Effect.result(handleOf(person)),
            ),
            send,
          );
          expect(answer._tag).toBe(stale <= 1 ? "Success" : "Failure");
          if (answer._tag === "Failure") {
            expect(answer.failure).toBeInstanceOf(AppAway);
          }
          expect(given()).toBe(Math.min(stale, 1) + 1);
        },
      ),
      { numRuns: 20 },
    );
  });
});
