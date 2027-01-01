// @vitest-environment node
import type { LinkedFilesOptions } from "./linked-files";
import { LinkRpcs, linksPath } from "@shikanime-studio/transfert-sdk/links";
import { Duration, Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import { RpcClient, RpcSerialization } from "effect/rpc";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { usualZips } from "../../testings/policy";
import { canZip } from "../transfert";
import { allowReading, answerLinks, readableFrom } from "./linked-files";

/** What a page of another app learns of a link. */

const Site = "https://transfert.test";
const id = fc.stringMatching(/^[a-z0-9]{20}$/);
const link = fc.record({
  id,
  title: fc.option(fc.string()),
  isLocked: fc.boolean(),
  isReceived: fc.boolean(),
  files: fc.array(
    fc.record({
      filename: fc.string({ minLength: 1 }),
      sizeBytes: fc.nat(),
      storedIn: fc.constantFrom("bucket" as const, "boites" as const),
    }),
    { minLength: 1, maxLength: 5 },
  ),
});
type Link = typeof link extends fc.Arbitrary<infer Made> ? Made : never;

const optionsFor = (links: readonly Link[]): LinkedFilesOptions => ({
  origins: ["https://fade.test"],
  zipped: usualZips,
  find: (wanted) => {
    const found = links.find(({ id }) => id === wanted);
    if (!found) return Promise.resolve(null);
    const { id, title, isReceived, files } = found;
    return Promise.resolve({
      transfer: { id, title, isReceived, userId: "sender", passwordHash: null },
      files: files.map((file, position) => ({ ...file, position })),
    });
  },
  mayOpen: ({ id }) =>
    Promise.resolve(!links.find((one) => one.id === id)!.isLocked),
});

const look = (links: readonly Link[], id: string) =>
  Effect.runPromise(
    RpcClient.make(LinkRpcs).pipe(
      Effect.flatMap((calls) => calls.look({ id })),
      Effect.mapError(({ _tag }) => _tag),
      Effect.result,
      Effect.scoped,
      Effect.provide(
        RpcClient.layerProtocolHttp({ url: `${Site}${linksPath}` }).pipe(
          Layer.provide([FetchHttpClient.layer, RpcSerialization.layerJson]),
        ),
      ),
      Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
        answerLinks(new Request(input, init), optionsFor(links)),
      ),
    ),
  );

describe("what is behind a link", () => {
  it("is told to who has it, unless it has a password or is for someone else", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(link, { maxLength: 3, selector: ({ id }) => id }),
        id,
        async (links, other) => {
          for (const { id, title, isLocked, isReceived, files } of links) {
            const expected = isLocked
              ? Result.fail(isReceived ? "LinkPrivate" : "LinkLocked")
              : Result.succeed({
                  title,
                  isZipped: canZip(files, usualZips),
                  files: files.map(({ filename, sizeBytes }, position) => ({
                    ...{ position, name: filename, size: sizeBytes },
                  })),
                });
            expect(await look(links, id)).toEqual(expected);
          }
          if (links.some(({ id }) => id === other)) return;
          expect(await look(links, other)).toEqual(Result.fail("LinkGone"));
        },
      ),
    );
  });
});

describe("an answer that depends on cookies", () => {
  const site = fc.constantFrom(
    ...["https://fade.test", "https://else.test", "null"],
  );
  it("can be read by the pages it is for, and by no others", async () => {
    await fc.assert(
      fc.property(
        fc.option(site),
        fc.uniqueArray(site),
        fc.constantFrom("GET", "POST", "OPTIONS"),
        fc.integer({ min: 1, max: 100_000 }),
        (origin, origins, method, seconds) => {
          const request = new Request(Site, {
            method,
            headers: origin === null ? {} : { origin },
          });
          const { headers } =
            method === "OPTIONS"
              ? allowReading(request, origins, {
                  readingFor: Duration.seconds(seconds),
                })
              : readableFrom(request, new Response("x"), origins);
          const isKnown = origin !== null && origins.includes(origin);
          expect(headers.get("access-control-allow-origin")).toBe(
            isKnown ? origin : null,
          );
          expect(headers.has("access-control-allow-credentials")).toBe(isKnown);
          expect(headers.get("vary")).toContain("origin");
          expect(headers.get("access-control-max-age")).toBe(
            method === "OPTIONS" ? String(seconds) : null,
          );
        },
      ),
    );
  });
});
