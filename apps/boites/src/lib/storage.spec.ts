import type { Platform } from "./boites-fixture";
import type { Storage } from "./storage";
import { Buffer } from "node:buffer";
import { partCount, PartSize } from "@shikanime-studio/vfs/drive";
import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startPlatform } from "./boites-fixture";
import { memoryStorage } from "./memory-storage-fixture";
import { r2Storage } from "./r2-storage";

/** What the rest of Boites counts on, whichever storage it has. */

vi.setConfig({ testTimeout: 120_000 });

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

const run = Effect.runPromise;

/** The bytes of a file, short or of several parts. */
const contentOf = (size: number) =>
  new Uint8Array(size).map((_, at) => (at * 7 + size) % 251);

const send = Effect.fnUntraced(function* (storage: Storage, bytes: Uint8Array) {
  const id = crypto.randomUUID();
  const size = bytes.length;
  const file = { id, size, session: yield* storage.open({ id, size }) };
  const parts: string[] = [];
  for (let part = 0; part < partCount(size); part++) {
    const some = bytes.slice(part * PartSize, (part + 1) * PartSize);
    // A part that is sent again takes the place of the first.
    yield* storage.fill(file, part, some);
    parts.push(yield* storage.fill(file, part, some));
  }
  return { file, parts };
});

const held = Effect.fnUntraced(function* (
  storage: Storage,
  id: string,
  part: { offset: number; length: number },
) {
  const stream = yield* storage.read(id, part);
  return stream && Buffer.concat([...(yield* Stream.runCollect(stream))]);
});

describe.each([
  ["R2", () => r2Storage(platform.env.BUCKET)],
  ["memory", memoryStorage],
])("a storage: %s", (_, make) => {
  it("gives back any of the bytes, also when it is finished twice", async () => {
    const storage = make();
    const check = async (size: number, from: number, some: number) => {
      const bytes = contentOf(size);
      const { file, parts } = await run(send(storage, bytes));
      await run(storage.finish(file, parts));
      await run(storage.finish(file, parts));
      const offset = Math.min(from, size - 1);
      const length = Math.min(some, size - offset);
      const got = await run(held(storage, file.id, { offset, length }));
      // Number by number would take a minute.
      expect(got?.equals(bytes.slice(offset, offset + length))).toBe(true);
      await run(storage.erase([file.id]));
    };
    const place = fc.nat({ max: 2 * PartSize });
    const more = fc.integer({ min: 1, max: 2 * PartSize });
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 5000 }), place, more, check),
      { numRuns: 20 },
    );
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: PartSize + 1, max: 2 * PartSize }),
        place,
        more,
        check,
      ),
      { numRuns: 2 },
    );
  });

  it("keeps a content when another session under its id is given up", async () => {
    const storage = make();
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(1, 100, PartSize + 1),
        fc.boolean(),
        async (size, isFinishedFirst) => {
          const bytes = contentOf(size);
          const { file, parts } = await run(send(storage, bytes));
          const session = await run(storage.open({ id: file.id, size }));
          const other = storage.giveUp({ ...file, session });
          if (!isFinishedFirst) await run(other);
          await run(storage.finish(file, parts));
          if (isFinishedFirst) await run(other);
          const got = await run(
            held(storage, file.id, { offset: 0, length: size }),
          );
          expect(got?.equals(bytes)).toBe(true);
          await run(storage.erase([file.id]));
        },
      ),
      { numRuns: 8 },
    );
  });

  it("has nothing of what is erased or given up, asked twice", async () => {
    const storage = make();
    const files = fc.array(
      fc.record({
        size: fc.integer({ min: 1, max: 100 }),
        end: fc.constantFrom("keep", "erase", "giveUp"),
      }),
      { minLength: 1, maxLength: 6 },
    );
    await fc.assert(
      fc.asyncProperty(files, async (all) => {
        const sent = [];
        for (const { size, end } of all) {
          const { file, parts } = await run(send(storage, contentOf(size)));
          if (end === "giveUp") {
            await run(storage.giveUp(file));
            await run(storage.giveUp(file));
            await run(storage.erase([file.id]));
          } else {
            await run(storage.finish(file, parts));
          }
          sent.push({ file, end });
        }
        const gone = sent
          .filter(({ end }) => end === "erase")
          .map(({ file }) => file.id);
        await run(storage.erase(gone));
        await run(storage.erase(gone));
        for (const { file, end } of sent) {
          const { id, size } = file;
          const got = await run(held(storage, id, { offset: 0, length: size }));
          if (end === "keep") {
            expect(got?.equals(contentOf(size))).toBe(true);
          } else {
            expect(got).toBeNull();
          }
        }
      }),
      { numRuns: 20 },
    );
  });
});
