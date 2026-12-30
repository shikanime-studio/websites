// @vitest-environment node
import { AppAway } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  FewestLetters,
  layer,
  NobodyFound,
  People,
  PeopleAccess,
  PeopleCaller,
  peoplePath,
  PeopleRpcs,
} from "./people";

const site = "https://accounts.test";
const person = fc.record({
  id: fc.uuid(),
  name: fc.string({ minLength: 1 }),
  email: fc.emailAddress(),
});
type Person = typeof person extends fc.Arbitrary<infer T> ? T : never;
const word = fc.stringMatching(/^[a-z]{2,80}$/);
const token = fc.stringMatching(/^[\w-]{1,40}$/);

/** Accounts with these people, for who brings `allowed`. */
const accounts =
  (people: readonly Person[], allowed: string): typeof fetch =>
  (input, init) => {
    const request = new Request(input, init);
    expect(new URL(request.url).pathname.replace(/\/$/, "")).toBe(peoplePath);
    return answerRpc(
      PeopleRpcs,
      Layer.merge(
        PeopleRpcs.toLayer({
          find: () =>
            Effect.succeed(
              people.map(({ id, name }) => ({ id, name, image: null })),
            ),
          invite: ({ person }) =>
            Effect.fromNullishOr(people.find(({ id }) => id === person)).pipe(
              Effect.mapBoth({
                onFailure: () => new NobodyFound(),
                onSuccess: ({ name, email }) => ({ name, email }),
              }),
            ),
        }),
        Layer.succeed(PeopleAccess, (call, { headers: { authorization } }) =>
          authorization === `Bearer ${allowed}`
            ? Effect.provideService(call, PeopleCaller, { person: "me" })
            : Effect.fail(new NotAuthorized()),
        ),
      ),
      request,
    );
  };

const run = <A, E>(effect: Effect.Effect<A, E, People>, send: typeof fetch) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provide(layer({ site })),
      Effect.provideService(FetchHttpClient.Fetch, send),
    ),
  );

describe("people", () => {
  it("finds and invites who is there, without an address at first", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(person, { selector: ({ id }) => id, maxLength: 4 }),
        fc.uuid(),
        word,
        token,
        async (people, stranger, name, token) => {
          expect(name.length).toBeGreaterThanOrEqual(FewestLetters);
          const send = accounts(people, token);
          expect(
            await run(
              Effect.flatMap(People, ({ find }) => find({ token, name })),
              send,
            ),
          ).toEqual(people.map(({ id, name }) => ({ id, name, image: null })));
          for (const { id, name, email } of people) {
            expect(
              await run(
                Effect.flatMap(People, ({ invite }) =>
                  invite({ token, person: id }),
                ),
                send,
              ),
            ).toEqual({ name, email });
          }
          expect(
            await run(
              Effect.flatMap(People, ({ invite }) =>
                Effect.flip(invite({ token, person: stranger })),
              ),
              send,
            ),
          ).toBeInstanceOf(NobodyFound);
        },
      ),
      { numRuns: 20 },
    );
  });

  it("says apart what is not allowed and what is away", async () => {
    await fc.assert(
      fc.asyncProperty(
        word,
        token,
        fc.integer({ min: 500, max: 599 }),
        async (name, token, status) => {
          const failure = Effect.flatMap(People, ({ find }) =>
            Effect.flip(find({ token, name })),
          );
          expect(await run(failure, accounts([], `${token}!`))).toBeInstanceOf(
            NotAuthorized,
          );
          expect(
            await run(failure, () =>
              Promise.resolve(new Response("away", { status })),
            ),
          ).toBeInstanceOf(AppAway);
          expect(
            await run(failure, () => Promise.reject(new Error("offline"))),
          ).toBeInstanceOf(AppAway);
        },
      ),
      { numRuns: 20 },
    );
  });
});
