// @vitest-environment node
import { Effect, Redacted } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { ownToken } from "./own-token";

// When a new one is asked for is in `newsroom.spec.ts` of `accounts-sdk`.

const accounts = {
  accountsSite: "https://accounts.test",
  clientId: "sorties",
  clientSecret: Effect.succeed(Redacted.make("secret")),
};

it("names the app that it is for", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.option(fc.webUrl(), { nil: undefined }),
      fc.uuid(),
      async (site, given) => {
        const asked: URLSearchParams[] = [];
        const token = ownToken({
          accounts,
          scope: "boites.own",
          ...(site !== undefined && { site }),
        });
        const get = token.get.pipe(
          Effect.provideService(FetchHttpClient.Fetch, async (input, init) => {
            const request = new Request(input, init);
            asked.push(new URLSearchParams(await request.text()));
            return Response.json({ access_token: given, expires_in: 600 });
          }),
        );
        expect(await Effect.runPromise(get)).toBe(given);
        expect(await Effect.runPromise(get)).toBe(given);
        expect(asked).toHaveLength(1);
        expect(asked[0]?.get("resource")).toBe(site ?? null);
        expect(asked[0]?.get("scope")).toBe("boites.own");
      },
    ),
  );
});

it("fails when Accounts gives none", async () => {
  await fc.assert(
    fc.asyncProperty(fc.jsonValue(), async (answer) => {
      const refused = ownToken({ accounts, scope: "boites.own" }).get.pipe(
        Effect.flip,
        Effect.provideService(FetchHttpClient.Fetch, () =>
          Promise.resolve(Response.json(answer)),
        ),
      );
      expect(await Effect.runPromise(refused)).toMatchObject({
        _tag: "NoOwnToken",
      });
    }),
  );
});
