import type { Findings } from "../lib/shoot/shoot";
import * as fc from "fast-check";
import { lookOf } from "../lib/shoot/likeness";
import { anyTiles, drawPicture } from "./picture";

const level = fc.double({ min: 0, max: 1, noNaN: true });

/**
 * Photos of a few scenes, so that some are of the same. Some are the same file,
 * and some were not checked.
 */
export const shoots: fc.Arbitrary<ReadonlyArray<Findings | undefined>> = fc
  .array(anyTiles, { minLength: 1, maxLength: 3 })
  .chain((scenes) => {
    const looks = scenes.map((tiles) =>
      lookOf(drawPicture(64, 64, (x, y) => tiles(x / 64, y / 64))),
    );
    const photo = fc.record({
      sharpness: fc.option(level),
      eyes: fc.option(fc.array(level, { maxLength: 3 })),
      light: fc.record({ black: level, white: level, range: level }),
      look: fc.constantFrom(...looks),
      ratio: fc.constantFrom(1.5, 2 / 3),
    });
    return fc.array(photo, { minLength: 1, maxLength: 9 }).chain((files) =>
      fc
        .array(fc.option(fc.nat(files.length - 1), { nil: undefined }), {
          maxLength: 12,
        })
        .map((places) =>
          places.map((place) =>
            place === undefined
              ? undefined
              : { ...files[place]!, digest: `${place}`.padStart(64, "0") },
          ),
        ),
    );
  });
