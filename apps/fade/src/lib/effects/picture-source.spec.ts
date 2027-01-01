// @vitest-environment node
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { idIn, withFreeId } from "./own-effects";
import {
  blendIn,
  Blends,
  nameOfFile,
  pictureIn,
  sourceWith,
  withBlend,
  withPicture,
} from "./picture-source";

const id = fc
  .array(fc.constantFrom(..."0123456789abcdef"), {
    ...{ minLength: 32, maxLength: 32 },
  })
  .map((digits) => digits.join(""));
const effect = fc.record({
  name: fc.string({ unit: "binary" }).map(nameOfFile),
  picture: id,
  blend: fc.constantFrom(...Blends),
});

describe("the source of an effect with a picture", () => {
  it("says what it was made of, and changes only what is asked", async () => {
    await fc.assert(
      fc.property(effect, effect, (one, other) => {
        const source = sourceWith(one);
        expect(pictureIn(source)).toBe(one.picture);
        expect(blendIn(source)).toBe(one.blend);
        const changed = withBlend(
          withPicture(source, other.picture),
          other.blend,
        );
        expect(changed).toBe(sourceWith({ ...other, name: one.name }));
      }),
    );
  });

  it("has the name of any file as one text", async () => {
    await fc.assert(
      fc.property(effect, (one) => {
        const [, label = ""] = /\blabel: (".*"),$/m.exec(sourceWith(one)) ?? [];
        expect(JSON.parse(label)).toBe(one.name || "Picture");
        expect(one.name.length).toBeLessThanOrEqual(40);
        // It throws at half a character.
        expect(() => encodeURIComponent(one.name)).not.toThrow();
      }),
    );
  });

  it("gets an id of its own, and keeps that of its picture", async () => {
    await fc.assert(
      fc.property(effect, fc.nat({ max: 5 }), (one, count) => {
        // Also where the picture comes before the effect.
        const source = `const own = Picture.make({ id: "${one.picture}" });
          export default PhotoEffect.make({ id: "own", pictures: { own } });`;
        const taken = Array.from({ length: count }, (_, at) =>
          at === 0 ? "own" : `own${at + 1}`,
        );
        const free = withFreeId(source, (id) => taken.includes(id));
        expect(pictureIn(free)).toBe(one.picture);
        expect(taken).not.toContain(idIn(free));
      }),
    );
  });

  it("is nothing that can be set in any other code", async () => {
    await fc.assert(
      fc.property(fc.string(), (source) => {
        expect(pictureIn(source)).toBeUndefined();
        expect(blendIn(source)).toBeUndefined();
      }),
    );
  });
});
