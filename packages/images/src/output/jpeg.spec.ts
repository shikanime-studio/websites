import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyJpeg, readNotes } from "../testings/jpeg";
import { exifSegment, profileSegment, withSegments } from "./jpeg";

const bytes = fc
  .uint8Array({ maxLength: 200 })
  .map((value) => new Uint8Array(value));

describe("withSegments", () => {
  it("replaces the notes, and never the picture", async () => {
    await fc.assert(
      fc.property(
        anyJpeg,
        fc.option(bytes),
        bytes,
        ({ jpeg, picture }, exif, profile) => {
          const file = withSegments(jpeg, [
            exifSegment(exif),
            profileSegment(profile),
          ]);
          const { notes, pictureAt } = readNotes(file);
          expect([...file.subarray(0, 2)]).toEqual([0xff, 0xd8]);
          expect(file.slice(pictureAt)).toEqual(picture);
          const bodies = notes.map(({ body }) => [...body]);
          const start = (text: string) => [...new TextEncoder().encode(text)];
          expect(bodies).toEqual([
            ...(exif ? [[...start("Exif\0\0"), ...exif]] : []),
            [...start("ICC_PROFILE\0"), 1, 1, ...profile],
          ]);
        },
      ),
    );
  });
});

describe("exifSegment", () => {
  it("is left out when a JPEG has no room for it", async () => {
    const Most = 0xffff - 2 - 6;
    await fc.assert(
      fc.property(fc.integer({ min: Most - 9, max: Most + 9 }), (length) => {
        const segment = exifSegment(new Uint8Array(length));
        expect(segment?.length).toBe(length > Most ? undefined : length + 10);
      }),
      { numRuns: 20 },
    );
  });
});
