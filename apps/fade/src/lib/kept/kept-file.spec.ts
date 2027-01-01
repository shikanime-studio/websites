import type { KeptModule } from "./kept-file";
import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  fileOf,
  gone,
  isGone,
  originOf,
  readKept,
  saidBy,
  writeKept,
} from "./kept-file";

const key = fc.string({ minLength: 1 });
const picture = fc.record({
  id: fc.constantFrom("0".repeat(32), "f".repeat(32)),
  contents: fc.uint8Array({ minLength: 1, maxLength: 20 }),
});
const declaration = { id: "one", label: "One", needs: [] };
const module: fc.Arbitrary<KeptModule> = fc.oneof(
  fc.record(
    {
      ...{ format: fc.constant(1), kind: fc.constant("effect"), key },
      ...{ addedAt: fc.nat(), source: fc.string() },
      origin: fc.record({ id: fc.string(), source: fc.string() }),
      pictures: fc.array(picture, { maxLength: 2 }),
    },
    { requiredKeys: ["format", "kind", "key", "addedAt", "source"] },
  ),
  fc.record({
    ...{ format: fc.constant(1), kind: fc.constant("preset"), key },
    preset: fc.record(
      {
        ...{ id: fc.uuid(), name: fc.string(), origin: fc.string() },
        modules: fc.dictionary(
          fc.constantFrom("light", "color"),
          fc.dictionary(fc.constantFrom("a", "b"), fc.integer()),
        ),
      },
      { requiredKeys: ["id", "name", "modules"] },
    ),
  }),
  fc.record({
    ...{ format: fc.constant(1), kind: fc.constant("live"), key },
    live: fc.record({
      ...{ source: fc.string(), declaration: fc.constant(declaration) },
    }),
  }),
);

describe("the file of a module", () => {
  it("reads back as what was written, under its own name only", async () => {
    await fc.assert(
      fc.property(module, fc.string(), (module, file) => {
        const text = Option.getOrThrow(writeKept(module));
        const read = Option.getOrThrow(readKept(fileOf(module.key), text));
        expect(read).toEqual(module);
        if (isGone(read)) return;
        expect(saidBy(read)).toBe(saidBy(module));
        expect(originOf(read)).toBe(originOf(module));
        fc.pre(file !== fileOf(module.key));
        expect(Option.isNone(readKept(file, text))).toBe(true);
      }),
    );
  });

  it("is of an effect where it does not say", async () => {
    await fc.assert(
      fc.property(fc.uuid(), fc.string(), (key, source) => {
        const file = { format: 1, key, name: "", addedAt: 1, source };
        expect(readKept(fileOf(key), JSON.stringify(file))).toMatchObject(
          Option.some({ kind: "effect", key, source }),
        );
      }),
    );
  });

  it("has nothing of one that is gone but its key", async () => {
    await fc.assert(
      fc.property(
        fc.uuid(),
        fc.constantFrom("apart" as const, "deleted" as const),
        (key, kind) => {
          const text = Option.getOrThrow(writeKept(gone(key, kind)));
          expect(JSON.parse(text)).toEqual({ format: 1, kind, key });
        },
      ),
    );
  });

  it("is nothing for any other text", async () => {
    await fc.assert(
      fc.property(fc.string(), fc.json(), (file, text) => {
        expect(Option.isNone(readKept(file, text))).toBe(true);
      }),
    );
  });
});
