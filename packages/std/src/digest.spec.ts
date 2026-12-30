import { createHash } from "node:crypto";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sha256 } from "./digest";

const run = (contents: Parameters<typeof sha256>[0]) =>
  Effect.runPromise(sha256(contents));

describe("sha256", () => {
  it("is that of Node, for text and for its bytes", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string({ unit: "grapheme" }), async (text) => {
        const hash = new Uint8Array(createHash("sha256").update(text).digest());
        const bytes = new TextEncoder().encode(text);
        expect(await run(text)).toEqual(hash);
        expect(await run(bytes)).toEqual(hash);
        expect(await run(bytes.buffer)).toEqual(hash);
      }),
    );
  });
});
