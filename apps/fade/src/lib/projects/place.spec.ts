// @vitest-environment node
import { isName } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { memoryPlace } from "../../testings/place";
import { addFiles } from "./place";

describe("addFiles", () => {
  it("keeps every photo, whatever it is called and however often", async () => {
    const name = fc.oneof(
      fc.string(),
      fc.constantFrom(
        "a.jpg",
        "a (2).jpg",
        "a:b?.jpg",
        "x/..",
        "é.raf",
        `${"é".repeat(125)}.jpg`,
      ),
    );
    const photos = fc.array(fc.tuple(name, fc.string()), { maxLength: 8 });
    await fc.assert(
      fc.asyncProperty(photos, photos, async (first, then) => {
        const place = await memoryPlace([]);
        const names: string[] = [];
        for (const some of [first, then]) {
          const files = some.map(([name, text]) => new File([text], name));
          const told: string[] = [];
          const added = await Effect.runPromise(
            addFiles(place, files, (name) => told.push(name)),
          );
          expect(told).toEqual(added);
          names.push(...added);
        }
        const texts = await Promise.all(
          names.map(async (id) => {
            const { vfs } = place;
            const all = await Effect.runPromise(vfs.list(vfs.root));
            const found = all.find((entry) => entry.name === id)!;
            return (await Effect.runPromise(vfs.file(found.id))).text();
          }),
        );
        const given = [...first, ...then];
        // Text is stored without halves of characters, as a file has it.
        const asStored = ([, text]: readonly [string, string]) =>
          new File([text], "x").text();
        expect(texts).toEqual(await Promise.all(given.map(asStored)));
        expect(names.every(isName)).toBe(true);
        const ending = /\.(?:jpg|raf)$/;
        expect(names.map((name) => ending.exec(name)?.[0])).toEqual(
          given.map(([name]) => ending.exec(name)?.[0]),
        );
      }),
    );
  });
});
