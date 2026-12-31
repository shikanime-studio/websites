import type { Upload } from "@shikanime-studio/vfs/server";
import type { Platform } from "../testings/platform";
import type { OpenBox, Store } from "./store";
import { Buffer } from "node:buffer";
import { partLength, PartSize } from "@shikanime-studio/vfs/server";
import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import {
  miscounted,
  needed,
  objects,
  startPlatform,
} from "../testings/platform";
import { collect } from "../testings/service";
import { newBox } from "../testings/stores";
import { describeBox } from "./boxes";
import { list, makeFolder, read, remove } from "./entries";
import { begin, cancel, fill, finish } from "./uploads";

vi.setConfig({ testTimeout: 120_000 });

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

const run = Effect.runPromise;
const create = (name: string, size: number) =>
  ({ kind: "create", folder: "root", name, size }) as const;

/** The same thing several times, all at the same time. */
const atOnce = <A, E>(
  times: number,
  ask: (at: number) => Effect.Effect<A, E>,
) =>
  Effect.forEach([...Array.from({ length: times }).keys()], ask, {
    concurrency: "unbounded",
  });

/** Sends a file, each request as often as `times` says, all at once. */
const send = (
  store: Store,
  box: OpenBox,
  what: Upload,
  bytes: Uint8Array,
  { id = crypto.randomUUID(), times = 1 } = {},
) => {
  const often = <A, E>(request: Effect.Effect<A, E>) =>
    atOnce(times, () => request);
  return Effect.gen(function* () {
    yield* often(begin(store, box, id, what));
    for (let part = 0; partLength(bytes.length, part) > 0; part++) {
      const some = bytes.slice(part * PartSize, (part + 1) * PartSize);
      yield* often(fill(store, box, { id, part }, some));
    }
    return yield* often(finish(store, box, id));
  });
};

const bytes = fc.uint8Array({ maxLength: 40 });

it("makes one file, however often each request arrives", async () => {
  const { store, box } = await newBox(platform);
  await fc.assert(
    fc.asyncProperty(
      bytes,
      fc.integer({ min: 1, max: 4 }),
      fc.integer({ min: 1, max: 3 }),
      async (all, times, rounds) => {
        const what = create(crypto.randomUUID(), all.length);
        const id = crypto.randomUUID();
        const files = [];
        for (let round = 0; round < rounds; round++) {
          files.push(
            ...(await run(send(store, box, what, all, { id, times }))),
          );
        }
        const there = await run(list(store, box, "root"));
        expect(there.filter(({ name }) => name === what.name)).toHaveLength(1);
        for (const file of files) expect(there).toContainEqual(file);
        const held = await run(
          Effect.flatMap(read(store, box, id, {}), collect),
        );
        expect(held).toEqual([...all]);
      },
    ),
    { numRuns: 25 },
  );
  expect(await objects(platform)).toEqual(await needed(platform));
});

it("makes one folder, however often it is asked", async () => {
  const { store, box } = await newBox(platform);
  await fc.assert(
    fc.asyncProperty(fc.integer({ min: 1, max: 6 }), async (times) => {
      const id = crypto.randomUUID();
      const what = { folder: "root", name: id };
      const made = await run(
        atOnce(times, () => makeFolder(store, box, id, what)),
      );
      expect(new Set(made.map((folder) => folder.id))).toEqual(new Set([id]));
      const there = await run(list(store, box, "root"));
      expect(there.filter(({ name }) => name === id)).toHaveLength(1);
    }),
    { numRuns: 15 },
  );
});

it("puts a file of several parts together, sent in any order", async () => {
  const { store, box } = await newBox(platform);
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 1, max: PartSize }),
      fc.shuffledSubarray([0, 1], { minLength: 2 }),
      fc.nat({ max: PartSize - 1 }),
      async (more, order, offset) => {
        const all = new Uint8Array(PartSize + more).map((_, at) => at % 251);
        const id = crypto.randomUUID();
        await run(
          Effect.gen(function* () {
            const what = create(id, all.length);
            yield* begin(store, box, id, what);
            for (const part of order) {
              const from = part * PartSize;
              const some = all.slice(from, from + PartSize);
              yield* fill(store, box, { id, part }, some);
              expect(yield* begin(store, box, id, what)).toMatchObject({
                kind: "open",
                arrived: expect.arrayContaining([part]) as number[],
              });
            }
            const { size } = yield* finish(store, box, id);
            expect(size).toBe(all.length);
            // Across the place where the two meet.
            const part = { offset, length: PartSize };
            const held = yield* Effect.flatMap(
              read(store, box, id, part),
              Stream.runCollect,
            );
            const expected = all.slice(offset, offset + PartSize);
            // Number by number would take a minute.
            expect(Buffer.concat(held).equals(expected)).toBe(true);
            yield* remove(store, box, id);
          }),
        );
      },
    ),
    // Their contents stay in the bin, and count.
    { numRuns: 2 },
  );
});

it("never goes over the quota, however many arrive at once", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(bytes, { minLength: 1, maxLength: 8 }),
      fc.nat({ max: 120 }),
      async (all, quota) => {
        const { store, box } = await newBox(platform, { quota });
        const answers = await run(
          Effect.forEach(
            all,
            (some) =>
              send(
                store,
                box,
                create(crypto.randomUUID(), some.length),
                some,
              ).pipe(
                Effect.as(some.length),
                Effect.catchTag("Full", () => Effect.succeed("full" as const)),
              ),
            { concurrency: "unbounded" },
          ),
        );
        const { used } = await run(describeBox(store, box));
        const kept = answers.filter((size) => size !== "full");
        expect(used).toBe(kept.reduce((sum, size) => sum + size, 0));
        expect(used).toBeLessThanOrEqual(quota);
        // It is only full when one of them did not fit in what was left.
        const largest = Math.max(...all.map(({ length }) => length));
        if (kept.length < all.length) {
          expect(used + largest).toBeGreaterThan(quota);
        }
      },
    ),
    { numRuns: 15 },
  );
});

it("says whose room is full, and never goes over that of everyone", async () => {
  const usedByEveryone = async () =>
    (await platform.env.DB.prepare(
      "select sum(used_bytes) as used from person",
    ).first<number>("used")) ?? 0;
  await fc.assert(
    fc.asyncProperty(
      fc.array(fc.record({ who: fc.nat({ max: 2 }), some: bytes }), {
        minLength: 1,
        maxLength: 8,
      }),
      fc.nat({ max: 60 }),
      fc.nat({ max: 120 }),
      async (all, quota, more) => {
        const before = await usedByEveryone();
        const room = { quota, mostOfAll: before + more };
        const people = [
          await newBox(platform, room),
          await newBox(platform, room),
          await newBox(platform, room),
        ] as const;
        const used = [0, 0, 0];
        for (const { who, some } of all) {
          const { store, box } = people[who] ?? people[0];
          const own = used[who] ?? 0;
          const together = used.reduce((sum, size) => sum + size, 0);
          const full =
            own + some.length > quota
              ? "Full"
              : together + some.length > more
                ? "StudioFull"
                : null;
          const what = create(crypto.randomUUID(), some.length);
          const answer = await run(
            send(store, box, what, some).pipe(
              Effect.as(null),
              Effect.catchTag(["Full", "StudioFull"], ({ _tag }) =>
                Effect.succeed(_tag),
              ),
            ),
          );
          expect(answer).toBe(full);
          if (full === null) used[who] = own + some.length;
        }
        const ids = people.map(() => crypto.randomUUID());
        // The last of it can't be shared by those who ask at the same moment.
        await run(
          Effect.forEach(
            people,
            ({ store, box }, at) =>
              Effect.exit(begin(store, box, ids[at] ?? "", create("last", 1))),
            { concurrency: "unbounded" },
          ),
        );
        expect(await usedByEveryone()).toBeLessThanOrEqual(before + more);
        for (const [at, { store, box }] of people.entries()) {
          await run(cancel(store, box, ids[at] ?? ""));
        }
        expect(await miscounted(platform)).toEqual([]);
      },
    ),
    { numRuns: 15 },
  );
});

it("takes an id for one thing only", async () => {
  const { store, box } = await newBox(platform);
  const other = await newBox(platform);
  await fc.assert(
    fc.asyncProperty(bytes, bytes, async (first, second) => {
      const id = crypto.randomUUID();
      const what = create(id, first.length);
      const [file] = await run(send(store, box, what, first, { id }));
      const others: [OpenBox, Upload][] = [
        [box, create(`${id}-b`, first.length)],
        [box, { kind: "replace", id, size: second.length }],
        [other.box, what],
      ];
      const refuseAll = async () => {
        for (const [where, wanted] of others) {
          const error = await run(Effect.flip(begin(store, where, id, wanted)));
          expect(error).toMatchObject({ _tag: "Changed" });
        }
      };
      await refuseAll();
      // Also once nobody remembers the upload, and only the file is left.
      await platform.env.DB.prepare("delete from upload where id = ?")
        .bind(id)
        .run();
      for (const [where, wanted] of others.slice(1)) {
        const error = await run(Effect.flip(begin(store, where, id, wanted)));
        expect(error).toMatchObject({ _tag: "Changed" });
      }
      expect(await run(begin(store, box, id, what))).toEqual({
        kind: "done",
        file,
      });
      const held = await run(Effect.flatMap(read(store, box, id, {}), collect));
      expect(held).toEqual([...first]);
    }),
    { numRuns: 10 },
  );
});

it("leaves nothing of an upload that is given up at any moment", async () => {
  const { store, box } = await newBox(platform);
  await fc.assert(
    fc.asyncProperty(bytes, fc.nat({ max: 3 }), async (all, moment) => {
      const id = crypto.randomUUID();
      const what = create(id, all.length);
      await run(
        Effect.gen(function* () {
          const sent = send(store, box, what, all, { id });
          const steps = [
            cancel(store, box, id),
            Effect.andThen(begin(store, box, id, what), cancel(store, box, id)),
            Effect.all([sent, cancel(store, box, id)], {
              concurrency: "unbounded",
            }),
            Effect.andThen(sent, cancel(store, box, id)),
          ];
          yield* Effect.exit(steps[moment] ?? Effect.void);
          // Cancelled for good, unless it arrived first.
          yield* cancel(store, box, id);
        }),
      );
      const { results } = await platform.env.DB.prepare(
        "select 1 from upload where finished_at is null",
      ).all();
      expect(results).toEqual([]);
      expect(await objects(platform)).toEqual(await needed(platform));
      expect(await miscounted(platform)).toEqual([]);
    }),
    { numRuns: 30 },
  );
});

it("keeps the bytes that a part has to have, and no others", async () => {
  const { store, box } = await newBox(platform);
  await fc.assert(
    fc.asyncProperty(
      fc.nat({ max: 40 }),
      bytes,
      fc.nat({ max: 2 }),
      async (size, some, part) => {
        const id = crypto.randomUUID();
        await run(begin(store, box, id, create(id, size)));
        const fits = part === 0 && size > 0 && some.length === size;
        const filled = await run(
          Effect.exit(fill(store, box, { id, part }, some)),
        );
        expect(filled._tag).toBe(fits ? "Success" : "Failure");
        const finished = await run(Effect.exit(finish(store, box, id)));
        expect(finished._tag).toBe(fits || size === 0 ? "Success" : "Failure");
      },
    ),
    { numRuns: 25 },
  );
});
