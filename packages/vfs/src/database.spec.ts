import { Effect } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { makeDatabase } from "./database";
import { describeLaws } from "./testings/laws";
import { contentsOf } from "./vfs";

describeLaws(
  "files in a database of the browser",
  Effect.sync(() => makeDatabase(crypto.randomUUID())),
);

it("has them on the next visit", async () => {
  await fc.assert(
    fc.asyncProperty(fc.uuid(), fc.uint8Array(), async (name, bytes) => {
      const blob = new Blob([bytes.slice()]);
      const found = Effect.gen(function* () {
        const before = makeDatabase(name);
        const made = yield* before.create({
          ...{ folder: before.root, name: "a.jpg" },
          ...contentsOf(blob),
        });
        const after = makeDatabase(name);
        expect(yield* after.list(after.root)).toEqual([made]);
        const file = yield* after.file(made.id);
        return yield* Effect.promise(() => file.bytes());
      });
      expect([...(await Effect.runPromise(found))]).toEqual([...bytes]);
    }),
    { numRuns: 20 },
  );
});
