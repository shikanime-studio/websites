import type { Used } from "./panel";
import type { Part } from "./written";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Declaration } from "./declaration";
import { Panel } from "./panel";
import { keyOf } from "./permission";
import { anyPermission } from "./testings/permission";
import { declarationOf, shownFrom } from "./written";

const words = fc
  .string({ minLength: 1, maxLength: 60 })
  .filter((text) => text.trim() === text);

/** Any part, which hands over what was done with it. */
const anyPart = (did: (what: unknown) => void): fc.Arbitrary<Part> =>
  fc.oneof(
    words.map((text) => ({ text })),
    words.map((button) => ({ button, press: () => did(button) })),
    fc
      .record({ slider: words, value: fc.integer({ min: 0, max: 9 }) })
      .map((slider) => ({ ...slider, min: 0, max: 9, move: did })),
  );

describe("what a module is written with", () => {
  it("becomes a panel whose controls each do their own", async () => {
    let done: unknown[] = [];
    const parts = fc.array(
      anyPart((what) => {
        done.push(what);
      }),
      { maxLength: 60 },
    );
    await fc.assert(
      fc.property(parts, fc.integer(), (written, moved) => {
        done = [];
        const { panel, uses } = shownFrom(written);
        expect(Schema.is(Panel)(panel)).toBe(true);
        for (const block of panel) {
          if (block._tag === "text") continue;
          const used: Used =
            block._tag === "button"
              ? { _tag: "pressed", id: block.id }
              : { _tag: "moved", id: block.id, value: moved };
          void uses.get(block.id)?.(used);
        }
        expect(done).toEqual(
          written.flatMap((part): readonly unknown[] =>
            "text" in part ? [] : "button" in part ? [part.button] : [moved],
          ),
        );
      }),
    );
  });

  it("names what it needs by key, and only what there is", async () => {
    const base = { id: "mean", label: "Mean", start: () => undefined };
    await fc.assert(
      fc.property(fc.array(anyPermission, { maxLength: 20 }), (needs) => {
        const declared = declarationOf({ ...base, needs: needs.map(keyOf) });
        expect(declared.needs).toEqual(needs);
        expect(Schema.is(Declaration)(declared)).toBe(true);
      }),
    );
    expect(() => declarationOf({ ...base, needs: ["camera"] })).toThrow(
      "camera",
    );
  });
});
