// @vitest-environment node
import { Buffer } from "node:buffer";
import { OwnKey } from "@shikanime-studio/harness";
import { Effect, Redacted, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { everKept } from "../../testings/database";
import { forgetAccess, keepAccess, openAccess } from "./access-store";

vi.mock("../database", () => import("../../testings/database"));

const starts = { openrouter: "sk-or-v1-", huggingface: "hf_oauth_" };
const access = fc
  .record({
    provider: fc.constantFrom(...OwnKey.ProviderId.literals),
    rest: fc.stringMatching(/^[0-9a-f]{40,64}$/),
  })
  .map(({ provider, rest }) =>
    Schema.decodeSync(OwnKey.Access)({
      ...{ provider, key: starts[provider] + rest },
    }),
  );

/** All that a copy of the storage would hold. */
const copied = () =>
  Buffer.concat(
    everKept.flatMap((one) =>
      one instanceof CryptoKey
        ? []
        : Object.values(one ?? {}).map((part) => Buffer.from(part)),
    ),
  ).toString("latin1");

describe("what a sign-in gave", () => {
  it("opens again until it is forgotten, and is never stored as it is", () =>
    fc.assert(
      fc.asyncProperty(access, async (given) => {
        const name = await Effect.runPromise(keepAccess(given));
        const opened = await Effect.runPromise(openAccess(name));
        expect(opened.provider).toBe(given.provider);
        const key = Redacted.value(given.key);
        expect(Redacted.value(opened.key)).toBe(key);
        expect(copied()).not.toContain(key.slice(-20));
        await Effect.runPromise(forgetAccess(name));
        const failed = await Effect.runPromise(Effect.flip(openAccess(name)));
        expect(failed.reason).toBe("refused");
      }),
    ));

  it("is shut with one lock, which can't be taken out of the browser", async () => {
    await fc.assert(
      fc.asyncProperty(access, async (given) => {
        await Effect.runPromise(keepAccess(given));
      }),
      { numRuns: 5 },
    );
    const locks = everKept.filter((one) => one instanceof CryptoKey);
    expect(locks.length).toBeGreaterThan(0);
    for (const lock of locks) {
      expect(lock.extractable).toBe(false);
      await expect(crypto.subtle.exportKey("raw", lock)).rejects.toThrow();
    }
  });
});
