// @vitest-environment node
import type { SortieLine } from "@shikanime-studio/sorties-sdk/about";
import {
  NotConnected,
  SortiesAway,
} from "@shikanime-studio/reiya-sdk/contract";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import * as About from "@shikanime-studio/sorties-sdk/about";
import {
  AboutAccess,
  AboutCaller,
  AboutRpcs,
} from "@shikanime-studio/sorties-sdk/about";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { layer, Sorties } from "./sorties";

vi.mock("cloudflare:workers", () => ({ env: {} }));

const line: fc.Arbitrary<SortieLine> = fc.record({
  title: fc.string(),
  path: fc.uuid().map((id) => `/sorties/${id}`),
  startsLocal: fc.option(fc.constantFrom("2027-07-08", "2027-07-08T10:30")),
  place: fc.option(fc.string()),
  peopleCount: fc.nat(),
});
const lines = fc.array(line, { maxLength: 10 });

/** Sorties, which lets in who shows this token. */
const answering =
  (sorties: readonly SortieLine[], expected: string) =>
  (request: Request): Promise<Response> => {
    const access = Layer.succeed(AboutAccess, (answer, { headers }) =>
      new Headers(headers).get("authorization") === `Bearer ${expected}`
        ? Effect.provideService(answer, AboutCaller, {
            app: "reiya",
            person: "me",
          })
        : Effect.fail(new NotAuthorized()),
    );
    const handlers = AboutRpcs.toLayer({
      about: () => Effect.succeed([...sorties]),
    });
    return answerRpc(AboutRpcs, Layer.merge(handlers, access), request);
  };

const ask = (
  tokenOf: () => Promise<string>,
  answer: (request: Request) => Promise<Response>,
  isAllowed = true,
) =>
  Effect.flatMap(Sorties, ({ about }) =>
    about(isAllowed ? { id: "1", userId: "me" } : null, "expo-2027"),
  ).pipe(
    Effect.provide(
      layer(tokenOf).pipe(
        Layer.provide(About.layer({ site: "https://sorties.test" })),
      ),
    ),
    Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
      answer(new Request(input, init)),
    ),
    Effect.result,
    Effect.runPromise,
  );

const refusal = <A, E>(result: Result.Result<A, E>) =>
  Result.isFailure(result) ? result.failure : null;

describe("someone's sorties to a convention", () => {
  it("come from Sorties, in the name of who asks", async () => {
    await fc.assert(
      fc.asyncProperty(lines, fc.uuid(), async (sorties, token) => {
        const told = await ask(
          () => Promise.resolve(token),
          answering(sorties, token),
        );
        expect(Result.getOrThrow(told)).toEqual(sorties);
      }),
      { numRuns: 25 },
    );
  });

  it("wait for them to allow it, or to allow it again", async () => {
    const right = () => Promise.resolve("right");
    const results = [
      await ask(right, answering([], "right"), false),
      await ask(right, answering([], "another")),
      await ask(
        () => Promise.reject(new Error("gone")),
        answering([], "right"),
      ),
    ];
    for (const result of results) {
      expect(refusal(result)).toBeInstanceOf(NotConnected);
    }
  });

  it("say when Sorties is away, whatever it answers", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(200, 404, 500, 503),
        fc.string(),
        async (status, body) => {
          const result = await ask(
            () => Promise.resolve("right"),
            () => Promise.resolve(new Response(body, { status })),
          );
          expect(refusal(result)).toBeInstanceOf(SortiesAway);
        },
      ),
      { numRuns: 25 },
    );
  });
});
