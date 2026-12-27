import type { ExportFormat } from "./encode";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ModelTagId } from "../codec/exif/exif";
import { wrapJpeg } from "../codec/exif/exif-fixture";
import { readExif } from "../codec/exif/exif-read";
import { encodePhoto } from "./encode";

afterEach(() => void vi.unstubAllGlobals());

const formats: ExportFormat[] = ["image/jpeg", "image/webp", "image/png"];
const tags = [{ tagId: ModelTagId, value: "X-T4" }];

/** A browser that writes some formats, and a PNG in place of the others. */
function stubCanvas(known: readonly string[]) {
  const asked: unknown[] = [];
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      constructor(width: number, height: number) {
        asked.push([width, height]);
      }

      getContext = () => ({ transferFromImageBitmap: () => {} });
      convertToBlob = async (options: { type: string }) => {
        asked.push(options);
        const type = known.includes(options.type) ? options.type : "image/png";
        return new Blob([new Uint8Array(wrapJpeg(new Uint8Array(0)))], {
          type,
        });
      };
    },
  );
  return asked;
}

describe("encodePhoto", () => {
  it("answers with the format asked for, or fails", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...formats),
        fc.subarray(formats),
        fc.double({ min: 0, max: 1, noNaN: true }),
        async (type, known, quality) => {
          const asked = stubCanvas(known);
          const bitmap = { width: 30, height: 20 } as ImageBitmap;
          const result = await Effect.runPromise(
            Effect.result(encodePhoto(bitmap, { type, quality }, tags)),
          );
          expect(asked).toEqual([[30, 20], { type, quality }]);
          const isKnown = type === "image/png" || known.includes(type);
          if (result._tag === "Failure") {
            expect(isKnown).toBe(false);
            expect(result.failure._tag).toBe("DrawFailed");
            return;
          }
          expect(isKnown).toBe(true);
          expect(result.success.type).toBe(type);
          const source = { file: result.success, mimeType: "image/jpeg" };
          const found = await Effect.runPromise(readExif(source));
          const kept = found.filter(({ tagId }) => tagId === ModelTagId);
          expect(kept).toEqual(type === "image/jpeg" ? tags : []);
        },
      ),
    );
  });
});
