import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anySaid } from "../../testings/details";
import { wrapJpeg, wrapPng, wrapWebp } from "../../testings/exif";
import { tiffWith } from "../../testings/tiff-with-notes";
import { editExif, emptyExif } from "../exif/exif-edit";
import { emptyPacket } from "../marks/write-marks";
import { changed } from "../marks/write-notes";
import { detailsInExif, exifOfDetails } from "./exif-details";
import { readDetails } from "./read-details";
import { putDetailsInPacket } from "./write-details";

const read = (bytes: Uint8Array<ArrayBuffer>, mimeType: string) =>
  Effect.runPromise(readDetails({ file: new Blob([bytes]), mimeType }));

const containers = fc.constantFrom(
  ["image/jpeg", wrapJpeg] as const,
  ["image/png", wrapPng] as const,
  ["image/webp", wrapWebp] as const,
  ["image/tiff", (tiff: Uint8Array) => new Uint8Array(tiff)] as const,
);

describe("readDetails", () => {
  it("finds the same EXIF in every kind of file", async () => {
    await fc.assert(
      fc.asyncProperty(containers, anySaid, async ([type, wrap], said) => {
        const changes = exifOfDetails(said, false);
        const tiff = Result.getOrThrow(editExif(emptyExif, changes));
        expect(await read(wrap(tiff), type)).toEqual(detailsInExif(tiff));
      }),
    );
  });

  it("finds the XMP of a TIFF", async () => {
    await fc.assert(
      fc.asyncProperty(anySaid, async (said) => {
        const how = Result.getOrThrow(putDetailsInPacket(emptyPacket, said));
        const packet = how ? changed(emptyPacket, how) : emptyPacket;
        const found = await read(tiffWith(packet), "image/tiff");
        const filled = Object.fromEntries(
          Object.entries(said).filter(
            ([, value]) =>
              value !== null && value !== "" && !Object.is(`${value}`, ""),
          ),
        );
        expect(found).toEqual(filled);
      }),
    );
  });

  it("says nothing of what it can't read", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uint8Array(), async (bytes) => {
        expect(await read(new Uint8Array(bytes), "image/jpeg")).toEqual({});
      }),
    );
  });
});
