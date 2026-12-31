import { Vfs } from "@shikanime-studio/vfs";
import { Effect, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import * as Files from "./files";

/** Its laws are tested on the real server, in `apps/boites`. */

const listing = (options: Files.FilesOptions, fetch: typeof globalThis.fetch) =>
  Effect.runPromise(
    Effect.flatMap(Vfs, (files) => Effect.result(files.list(files.root))).pipe(
      Effect.provide(Files.layer(options)),
      Effect.provideService(FetchHttpClient.Fetch, fetch),
    ),
  );

const Token = fc.option(fc.stringMatching(/^[\w-]{1,40}$/));

it("asks Boites at its site, with the token there is", async () => {
  await fc.assert(
    fc.asyncProperty(fc.webUrl(), Token, async (url, token) => {
      const { origin: site } = new URL(url);
      const asked: Request[] = [];
      await listing({ site, token: Effect.succeed(token) }, (input, init) => {
        asked.push(new Request(input, init));
        return Promise.resolve(new Response(null, { status: 503 }));
      });
      expect(asked.map(({ url }) => url)).toEqual([`${site}/rpc/`]);
      expect(asked[0]?.headers.get("authorization")).toBe(
        token === null ? null : `Bearer ${token}`,
      );
    }),
  );
});

it("takes whatever is not an answer of Boites for no answer", async () => {
  const site = "https://boites.test";
  await fc.assert(
    fc.asyncProperty(
      fc.uint8Array().map((bytes) => bytes.slice()),
      fc.constantFrom(200, 404, 500),
      async (body, status) => {
        const heard = await listing({ site, token: Effect.succeed(null) }, () =>
          Promise.resolve(new Response(body, { status })),
        );
        expect(Result.isFailure(heard) && heard.failure._tag).toBe(
          "Unavailable",
        );
      },
    ),
  );
});

it("says which trace a call is a part of only when it is told to", async () => {
  const site = "https://boites.test";
  await fc.assert(
    fc.asyncProperty(
      fc.option(fc.boolean(), { nil: undefined }),
      async (isTraced) => {
        const asked: Request[] = [];
        const token = Effect.succeed(null);
        const options = {
          site,
          token,
          ...(isTraced === undefined ? {} : { isTraced }),
        };
        await listing(options, (input, init) => {
          asked.push(new Request(input, init));
          return Promise.resolve(new Response(null, { status: 503 }));
        });
        expect(asked.map(({ headers }) => headers.has("traceparent"))).toEqual([
          isTraced === true,
        ]);
      },
    ),
  );
});
