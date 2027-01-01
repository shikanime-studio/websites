// @vitest-environment node
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { OnScreen, photosIn, withoutName, withPhotos } from "./ask-work";

/** As files are called, with what JSON writes in another way. */
const names = fc
  .tuple(fc.stringMatching(/^[A-Za-z0-9_ "\\]{4,12}$/), fc.nat())
  .map(([name, count]) => `${name}${count}.jpg`);

describe("the photos that a tool is told of", () => {
  it("are all found, and can be called something else and back", async () => {
    await fc.assert(
      fc.property(
        names,
        fc.uniqueArray(names),
        names,
        (photo, photos, text) => {
          const input = { photo, photos, label: text, commands: [{ photo }] };
          expect(photosIn(input)).toEqual([photo, ...photos]);
          const there = withPhotos(input, (name) => `x${name}`);
          expect(there).toMatchObject({ label: text, commands: [{ photo }] });
          expect(withPhotos(there, (name) => name.slice(1))).toEqual(input);
        },
      ),
    );
  });

  it("are not named in what is said without their name", async () => {
    await fc.assert(
      fc.property(names, fc.string(), (photo, rest) => {
        for (const said of [
          `${rest} ${photo} ${rest}`,
          JSON.stringify({ photo, rest }),
        ]) {
          const hidden = withoutName(said, photo);
          expect(hidden).not.toContain(photo);
          expect(hidden).toContain(OnScreen);
        }
      }),
    );
  });
});
