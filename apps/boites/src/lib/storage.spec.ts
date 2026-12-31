import type { Platform } from "../testings/platform";
import type { Held, Storage } from "./storage";
import { Buffer } from "node:buffer";
import { partCount, PartSize } from "@shikanime-studio/vfs/server";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { newGoogle } from "../testings/google";
import { memoryStorage } from "../testings/memory-storage";
import { startPlatform } from "../testings/platform";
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
  const named = { id, size, name: `${id}.jpg` };
  const file = { ...named, session: yield* storage.open(named) };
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
  content: Held,
  part: { offset: number; length: number },
) {
  const stream = yield* storage.read(content, part);
  if (!stream) return null;
  const bytes = yield* Effect.promise(() => new Response(stream).arrayBuffer());
  return Buffer.from(bytes);
});

describe.each([
  ["R2", () => Promise.resolve(r2Storage(platform.env.BUCKET))],
  ["Google Drive", async () => (await newGoogle(platform)).storage],
  ["memory", () => Promise.resolve(memoryStorage())],
])("a storage: %s", (_, make) => {
  it("gives back any of the bytes, also when it is finished twice", async () => {
    const storage = await make();
    const check = async (size: number, from: number, some: number) => {
      const bytes = contentOf(size);
      const { file, parts } = await run(send(storage, bytes));
      const storageName = await run(storage.finish(file, parts));
      const content = { id: file.id, storageName };
      expect(await run(storage.finish(file, parts))).toBe(storageName);
      const offset = Math.min(from, size - 1);
      const length = Math.min(some, size - offset);
      const got = await run(held(storage, content, { offset, length }));
      // Number by number would take a minute.
      expect(got?.equals(bytes.slice(offset, offset + length))).toBe(true);
      await run(storage.erase([content]));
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
    const storage = await make();
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(1, 100, PartSize + 1),
        fc.boolean(),
        async (size, isFinishedFirst) => {
          const bytes = contentOf(size);
          const { file, parts } = await run(send(storage, bytes));
          const session = await run(storage.open(file));
          const other = storage.giveUp({ ...file, session });
          if (!isFinishedFirst) await run(other);
          const storageName = await run(storage.finish(file, parts));
          const content = { id: file.id, storageName };
          if (isFinishedFirst) await run(other);
          const got = await run(
            held(storage, content, { offset: 0, length: size }),
          );
          expect(got?.equals(bytes)).toBe(true);
          await run(storage.erase([content]));
        },
      ),
      { numRuns: 8 },
    );
  });

  it("has nothing of what is erased or given up, asked twice", async () => {
    const storage = await make();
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
          let storageName: string | null = null;
          if (end === "giveUp") {
            await run(storage.giveUp(file));
            await run(storage.giveUp(file));
            await run(storage.erase([{ id: file.id, storageName }]));
          } else {
            storageName = await run(storage.finish(file, parts));
          }
          sent.push({ size, end, content: { id: file.id, storageName } });
        }
        const gone = sent
          .filter(({ end }) => end === "erase")
          .map(({ content }) => content);
        await run(storage.erase(gone));
        await run(storage.erase(gone));
        for (const { size, end, content } of sent) {
          const part = { offset: 0, length: size };
          const got = await run(held(storage, content, part));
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
