import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { compiledOnce } from "./wasm";

afterEach(() => void vi.unstubAllGlobals());

/** A program that does nothing. */
const Empty = Uint8Array.of(0, 0x61, 0x73, 0x6d, 1, 0, 0, 0);

const answers = {
  refused: async () => new Response(null, { status: 503 }),
  offline: async () => {
    throw new TypeError("Failed to fetch");
  },
  broken: async () => new Response("<!doctype html>"),
  fine: async () => new Response(Empty),
};

describe("compiledOnce", () => {
  it("asks until it has the program, and then never again", async () => {
    const answer = fc.constantFrom(
      ...(["refused", "offline", "broken", "fine"] as const),
    );
    await fc.assert(
      fc.property(fc.webUrl(), fc.array(answer), async (url, list) => {
        const asked: string[] = [];
        let next: keyof typeof answers = "fine";
        vi.stubGlobal("fetch", (from: string) => {
          asked.push(from);
          return answers[next]();
        });
        const program = compiledOnce(url);
        let isKnown = false;
        for (const [i, kind] of list.entries()) {
          next = kind;
          const result = await Effect.runPromise(Effect.result(program));
          isKnown ||= kind === "fine";
          expect(result._tag).toBe(isKnown ? "Success" : "Failure");
          const first = list.indexOf("fine");
          const most = first === -1 ? list.length : first + 1;
          expect(asked).toEqual(
            Array.from({ length: Math.min(i + 1, most) }).fill(url),
          );
        }
      }),
    );
  });
});
