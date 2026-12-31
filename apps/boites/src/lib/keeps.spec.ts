import type { Platform } from "../testings/platform";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startPlatform } from "../testings/platform";
import { newBox } from "../testings/stores";
import { keep } from "./keeps";
import { begin, fill, finish } from "./uploads";

vi.setConfig({ testTimeout: 60_000 });

// That what is kept stays, and then goes, is in `clean.spec.ts`.

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

const addFile = async ({ store, box }: Awaited<ReturnType<typeof newBox>>) => {
  const id = crypto.randomUUID();
  const what = { kind: "create", folder: "root", name: id, size: 1 } as const;
  await Effect.runPromise(
    Effect.gen(function* () {
      yield* begin(store, box, id, what);
      yield* fill(store, box, { id, part: 0 }, Uint8Array.of(1));
      yield* finish(store, box, id);
    }),
  );
  return id;
};

it("keeps all that it is asked to, or nothing, and one set for an id", async () => {
  const mine = await newBox(platform);
  const { store, box } = mine;
  const [a, b, c] = [
    await addFile(mine),
    await addFile(mine),
    await addFile(mine),
  ];
  const foreign = await addFile(await newBox(platform));
  const some = fc.array(fc.constantFrom(a, b, c, foreign, "none"), {
    minLength: 1,
    maxLength: 6,
  });
  await fc.assert(
    fc.asyncProperty(some, some, async (first, second) => {
      const id = crypto.randomUUID();
      const outcome = (revisions: string[]) =>
        Effect.runPromise(
          keep(store, box, id, revisions).pipe(
            Effect.match({
              onSuccess: () => "kept",
              onFailure: ({ _tag }) => _tag,
            }),
          ),
        );
      const isWhole = (revisions: string[]) =>
        revisions.every((one) => one !== foreign && one !== "none");
      const now = isWhole(first) ? "kept" : "NotFound";
      expect(await outcome(first)).toBe(now);
      const isSame =
        new Set(first).size === new Set(second).size &&
        first.every((one) => second.includes(one));
      const expected = isWhole(first)
        ? isSame
          ? "kept"
          : "Changed"
        : isWhole(second)
          ? "kept"
          : "NotFound";
      expect(await outcome(second)).toBe(expected);
    }),
    { numRuns: 40 },
  );
});
