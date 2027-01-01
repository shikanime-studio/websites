import type { Platform } from "../testings/platform";
import type { Bucket } from "./bucket";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startPlatform, storesOf } from "../testings/platform";

let platform: Platform;
let bucket: Bucket;
beforeAll(async () => {
  platform = await startPlatform();
  ({ bucket } = storesOf(platform));
}, 60_000);
afterAll(() => platform.dispose());

const bytesOf = async (contents: ReadableStream | null) =>
  contents && (await new Response(contents).bytes());

/** Contents, and a part that is in them. */
const cut = fc
  .uint8Array({ minLength: 1, maxLength: 200 })
  .chain((contents) =>
    fc
      .nat(contents.length - 1)
      .chain((offset) =>
        fc
          .integer({ min: 1, max: contents.length - offset })
          .map((length) => ({ contents, part: { offset, length } })),
      ),
  );

describe("the bucket", () => {
  it("gives back what was put in, whole and in part", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uuid(), cut, async (id, { contents, part }) => {
        const objectKey = `${id}/0`;
        await bucket.put({ objectKey, filename: "a.txt" }, contents);
        expect(await bytesOf(await bucket.read(objectKey))).toEqual(contents);
        const { offset, length } = part;
        expect(await bytesOf(await bucket.read(objectKey, part))).toEqual(
          contents.slice(offset, offset + length),
        );
      }),
      { numRuns: 25 },
    );
  });

  it("knows what each link has, until it is removed", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(fc.uuid(), { minLength: 2, maxLength: 2 }),
        fc.integer({ min: 0, max: 5 }),
        async (ids, count) => {
          const [mine, other] = ids.map((id) =>
            Array.from({ length: count + 1 }, (_, at) => `${id}/${String(at)}`),
          );
          for (const objectKey of [...mine!, ...other!]) {
            await bucket.put({ objectKey, filename: "a.txt" }, "contents");
          }
          expect(await bucket.keysOf(ids[0]!)).toEqual(new Set(mine));
          await bucket.remove(mine!);
          expect(await bucket.keysOf(ids[0]!)).toEqual(new Set());
          expect(await bucket.read(mine![0]!)).toBeNull();
          expect(await bucket.keysOf(ids[1]!)).toEqual(new Set(other));
        },
      ),
      { numRuns: 15 },
    );
  });
});
