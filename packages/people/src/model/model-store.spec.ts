import type { ModelCache } from "./model-store";
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { loadModel } from "./model-store";

const bytes = fc.uint8Array({ minLength: 1, maxLength: 40 }).map(
  // In a buffer of its own, as those of a browser are.
  (list) => Uint8Array.from(list),
);
const url = "/models/some";

/** Keeps what it is given, or fails at everything. */
function fakeCache(isBroken: boolean, first?: Uint8Array<ArrayBuffer>) {
  const kept = new Map<unknown, ArrayBuffer>(
    first ? [[url, first.slice().buffer]] : [],
  );
  const cache: ModelCache = {
    match: async (key) => {
      if (isBroken) throw new Error("No storage here");
      const found = kept.get(key);
      return found && new Response(found.slice(0));
    },
    put: async (key, response) => {
      if (isBroken) throw new Error("No room");
      kept.set(key, await response.arrayBuffer());
    },
  };
  return { cache, kept };
}

const modelOf = (file: Uint8Array) => ({
  ...{ id: "some", source: "https://models.example/some" },
  sha256: createHash("sha256").update(file).digest("hex"),
});

describe("loadModel", () => {
  it("only ever gives the model itself, and downloads it once", async () => {
    const answer = fc.oneof(
      fc.record({ kind: fc.constantFrom("whole", "offline", "missing") }),
      fc.record({ kind: fc.constant("damaged"), other: bytes }),
    );
    const some = fc.record({
      file: bytes,
      before: fc.option(bytes, { nil: undefined }),
      answers: fc.array(answer, { minLength: 1, maxLength: 5 }),
      isBroken: fc.boolean(),
      hasCache: fc.boolean(),
    });
    await fc.assert(
      fc.asyncProperty(some, async (given) => {
        const { file, before, answers, isBroken, hasCache } = given;
        const { cache, kept } = fakeCache(isBroken, before);
        const model = modelOf(file);
        const isSame = (other: Uint8Array) => Buffer.compare(other, file) === 0;
        let isKept =
          hasCache && !isBroken && before !== undefined && isSame(before);
        for (const one of answers) {
          let downloads = 0;
          const exit = await Effect.runPromiseExit(
            loadModel(model, url, hasCache ? cache : null, async () => {
              downloads++;
              if (one.kind === "offline") throw new TypeError("No network");
              if (one.kind === "missing") {
                return new Response(null, { status: 404 });
              }
              return new Response("other" in one ? one.other : file.slice());
            }),
          );
          expect(downloads).toBe(isKept ? 0 : 1);
          const isWhole =
            isKept ||
            one.kind === "whole" ||
            ("other" in one && isSame(one.other));
          expect(Exit.isSuccess(exit)).toBe(isWhole);
          if (Exit.isSuccess(exit)) expect(isSame(exit.value)).toBe(true);
          else expect(String(exit.cause)).toContain("ModelUnavailable");
          isKept = isWhole && hasCache && !isBroken;
        }
        if (isKept) expect(isSame(new Uint8Array(kept.get(url)!))).toBe(true);
      }),
    );
  });
});
