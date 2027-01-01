import type { Photo } from "../../testings/containers";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyPhoto, buildPicture } from "../../testings/containers";
import { anySaid } from "../../testings/details";
import { NoDetails } from "../details/details";
import { readDetails } from "../details/read-details";
import { putDetailsInPhoto } from "../details/write-details";
import { changed } from "../marks/write-notes";
import { containerOf, putHeld, readHeld } from "./containers";

const read = async ({ mimeType, bytes }: Omit<Photo, "picture">) => ({
  ...NoDetails,
  ...(await Effect.runPromise(
    readDetails({ file: new Blob([bytes]), mimeType }),
  )),
});

const put = (photo: Photo, said: Parameters<typeof putDetailsInPhoto>[1]) => {
  const how = Result.getOrThrow(putDetailsInPhoto(photo, said));
  return how ? { ...photo, bytes: changed(photo.bytes, how) } : photo;
};

/** In a file where a picture may come in two parts. */
const holds = (bytes: Uint8Array, picture: Uint8Array): boolean => {
  const text = new TextDecoder("latin1").decode(bytes);
  const [start, end] = [picture.subarray(0, 3), picture.subarray(3)].map(
    (part) => new TextDecoder("latin1").decode(part),
  );
  return text.includes(start!) && text.includes(end!);
};

describe("putDetailsInPhoto", () => {
  it("writes what is read again, and leaves the picture", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[anyPhoto, anySaid, anySaid],
        async (photo, first, second) => {
          const before = await read(photo);
          const once = put(photo, first);
          const after = put(once, second);
          expect(await read(after)).toEqual({ ...before, ...first, ...second });
          expect(holds(after.bytes, photo.picture)).toBe(true);
          expect(putDetailsInPhoto(after, second)).toEqual(
            Result.succeed(null),
          );
        },
      ),
      { numRuns: 400 },
    );
  });

  it("leaves nothing of what was taken out", async () => {
    const title = "Only-in-this-title";
    await fc.assert(
      fc.asyncProperty(anyPhoto, anySaid, async (photo, said) => {
        const after = put(
          put(photo, { ...said, title, author: title }),
          NoDetails,
        );
        expect(await read(after)).toEqual(NoDetails);
        const text = new TextDecoder("latin1").decode(after.bytes);
        expect(text).not.toContain("GPSL");
        expect(text).not.toContain(title);
      }),
    );
  });

  it("changes nothing of what is damaged, or the details alone", async () => {
    const damage = fc.record({
      ...{ at: fc.nat(), length: fc.nat(20) },
      bytes: fc.uint8Array({ maxLength: 20 }),
    });
    await fc.assert(
      fc.asyncProperty(anyPhoto, damage, anySaid, async (photo, hurt, said) => {
        const offset = hurt.at % photo.bytes.length;
        const bytes = changed(photo.bytes, {
          offset,
          length: Math.min(hurt.length, photo.bytes.length - offset),
          bytes: new Uint8Array(hurt.bytes),
        });
        const how = putDetailsInPhoto({ ...photo, bytes }, said);
        if (Result.isFailure(how) || !how.success) return;
        const after = { ...photo, bytes: changed(bytes, how.success) };
        expect(await read(after)).toMatchObject(said);
      }),
      { numRuns: 1000 },
    );
  });

  it("writes into no photo from a sensor", async () => {
    const mimeType = fc.constantFrom(
      ...["image/x-sony-arw", "image/x-fujifilm-raf", "image/x-adobe-dng"],
      ...["image/x-nikon-nef", undefined],
    );
    await fc.assert(
      fc.property(anyPhoto, mimeType, anySaid, ({ bytes }, mimeType, said) => {
        const how = putDetailsInPhoto({ bytes, mimeType }, said);
        expect(Result.isFailure(how)).toBe(true);
      }),
    );
  });

  it("writes into no such photo that calls itself a TIFF", async () => {
    const sensor = fc.constantFrom(330, 50706);
    await fc.assert(
      fc.property(
        ...[fc.uint8Array({ minLength: 4 }), fc.boolean(), sensor, anySaid],
        (picture, littleEndian, tag, said) => {
          const bytes = buildPicture(picture, { littleEndian, maker: "x" });
          // The tag of the maker, which is the first one, is this one instead.
          new DataView(bytes.buffer).setUint16(10, tag, littleEndian);
          const how = putDetailsInPhoto(
            { bytes, mimeType: "image/tiff" },
            said,
          );
          expect(Result.isFailure(how)).toBe(true);
        },
      ),
    );
  });
});

describe("putHeld", () => {
  it("keeps both notes as they are given", async () => {
    const note = fc.uint8Array({ minLength: 20, maxLength: 60 });
    await fc.assert(
      fc.property(anyPhoto, note, ({ bytes, mimeType }, xmp) => {
        const container = containerOf(mimeType)!;
        const before = Result.getOrThrow(readHeld(container, bytes));
        const after = Result.getOrThrow(putHeld(container, bytes, { xmp }));
        const now = Result.getOrThrow(readHeld(container, after));
        expect(now.xmp!.subarray(0, xmp.length)).toEqual(xmp);
        if (mimeType !== "image/tiff") expect(now.exif).toEqual(before.exif);
      }),
    );
  });
});
