// @vitest-environment node
import { usageScope } from "@shikanime-studio/sdk/usage";
import { Effect, Schema } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { usageOf } from "./usage";

/** Effect keeps the first `fetch` that it finds, so only its answers change. */
const asked = vi.fn((_: string | URL | Request) =>
  Promise.resolve(new Response()),
);
beforeAll(() => void vi.stubGlobal("fetch", asked));
afterAll(() => vi.unstubAllGlobals());

const readTimes = Schema.decodeUnknownSync(
  Schema.Struct({ iat: Schema.Int, exp: Schema.Int }),
);
const sites = { transfert: "https://transfert.test" };

it("asks each app in its own name for one minute, and goes on without who does not answer", async () => {
  const silence = fc.constantFrom<() => Promise<Response>>(
    () => Promise.reject(new TypeError("unreachable")),
    () => Promise.resolve(new Response("<html>", { status: 502 })),
    () => Promise.resolve(Response.json([{ what: "is this" }])),
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
  await fc.assert(
    fc.asyncProperty(fc.uuid(), silence, async (person, answer) => {
      asked.mockClear();
      asked.mockImplementation(answer);
      const sign = vi.fn((_: Record<string, unknown>) =>
        Promise.resolve("token"),
      );
      expect(await Effect.runPromise(usageOf(person, { sites, sign }))).toEqual(
        [{ _tag: "Away", app: "transfert" }],
      );
      expect(sign).toHaveBeenCalledWith(
        expect.objectContaining({
          ...{ sub: person, aud: sites.transfert, scope: usageScope },
          client_id: "accounts",
        }),
      );
      const { iat, exp } = readTimes(sign.mock.calls[0]?.[0]);
      expect(exp - iat).toBe(60);
      expect(String(asked.mock.calls[0]?.[0])).toMatch(
        /^https:\/\/transfert\.test\/rpc\/usage\/?$/,
      );
    }),
    { numRuns: 12 },
  );
});
