import type { FileEntry } from "@shikanime-studio/vfs";
import { isName, layerMemory, Vfs } from "@shikanime-studio/vfs";
import { Effect, Exit, Layer, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { TestBoites } from "../../testings/boites";
import { namesOf, throughBoites } from "./passing";

/** Some have the same name, or one that Boites refuses. */
const name = fc.oneof(
  fc.constantFrom("a.jpg", "a (2).jpg", "a:b.jpg", "2"),
  fc.string({ minLength: 1, maxLength: 20 }),
);

describe("namesOf", () => {
  it("gives each a name of its own, and keeps those that it can", async () => {
    await fc.assert(
      fc.property(fc.array(name, { maxLength: 20 }), (all) => {
        const names = namesOf(all.map((one) => ({ name: one })));
        expect(names.every(isName)).toBe(true);
        expect(new Set(names).size).toBe(all.length);
        if (all[0] !== undefined && isName(all[0])) {
          expect(names[0]).toBe(all[0]);
        }
      }),
    );
  });
});

const files = fc.array(
  fc.record({ name, bytes: fc.uint8Array({ minLength: 1, maxLength: 100 }) }),
  { minLength: 1, maxLength: 6 },
);

const bytesOf = (file: FileEntry) =>
  Effect.gen(function* () {
    const boites = yield* Vfs;
    const parts = yield* Stream.runCollect(boites.read(file.id));
    return parts.flatMap((part) => [...part]);
  });

it("has all files there while the link is made, and none of them after", () =>
  fc.assert(
    fc.asyncProperty(files, fc.boolean(), async (all, works) => {
      const boites = new TestBoites(new Map());
      const told: number[] = [];
      const seen = Effect.gen(function* () {
        const found: number[][] = [];
        const exit = yield* Effect.exit(
          throughBoites({
            folder: "for a link",
            files: all.map(
              (file) => new File([new Uint8Array(file.bytes)], file.name),
            ),
            onSent: (bytes) => told.push(bytes),
            use: (entries) =>
              Effect.gen(function* () {
                found.push(...(yield* Effect.forEach(entries, bytesOf)));
                return works ? "made" : yield* Effect.fail("not made");
              }),
          }),
        );
        const { list, root } = yield* Vfs;
        return { exit, found, left: yield* list(root) };
      }).pipe(Effect.provide(Layer.merge(layerMemory, boites.layer)));
      const { exit, found, left } = await Effect.runPromise(seen);

      expect(exit).toEqual(
        works ? Exit.succeed("made") : Exit.fail("not made"),
      );
      expect(found).toEqual(all.map(({ bytes }) => [...bytes]));
      expect(told.at(-1)).toBe(all.reduce((sum, f) => sum + f.bytes.length, 0));
      expect(told).toEqual([...told].sort((a, b) => a - b));
      expect(left).toEqual([]);
      // The folder alone, and never all that is in their bin.
      expect(boites.erased).toEqual([expect.any(String)]);
    }),
  ));
