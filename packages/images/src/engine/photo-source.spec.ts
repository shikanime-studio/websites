import type { ArwFixture } from "../codec/arw/arw-fixture";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ArwTag } from "../codec/arw/arw";
import { buildArw } from "../codec/arw/arw-fixture";
import { buildTiff, wrapJpeg } from "../codec/exif/exif-fixture";
import { buildRaf, XTrans } from "../codec/raf/raf-fixture";
import { readPhoto } from "./photo-source";

const Raf = "image/x-fujifilm-raf";
const read = (file: Blob, mimeType?: string, largestSide?: number) =>
  Effect.runPromise(readPhoto({ file, mimeType }, largestSide));
const Orientation = 0x0112;

const jpegTurned = (orientation: number) =>
  wrapJpeg(
    buildTiff({
      littleEndian: true,
      entries: [{ tag: Orientation, value: orientation }],
    }),
  );

const raf = (pixels: number, jpeg?: Uint8Array) =>
  new Blob([
    buildRaf({
      ...{ width: 12, height: 8, data: new Uint16Array(pixels), black: 0 },
      ...{ crop: { x: 0, y: 0, width: 12, height: 8 }, pattern: XTrans },
      ...{ whiteBalance: [1, 1, 1], ...(jpeg && { jpeg }) },
    }),
  ]);
const Whole = 12 * 8;

/** The browser's decoder, which here gives back what it was asked to decode. */
beforeEach(() => {
  vi.stubGlobal("createImageBitmap", async (blob: Blob) => blob);
});
afterEach(() => void vi.unstubAllGlobals());

describe("readPhoto", () => {
  it("gives the sensor data when it fits the GPU, or else the JPEG", async () => {
    const jpeg = jpegTurned(1);
    await fc.assert(
      fc.property(fc.nat(24), fc.boolean(), async (largestSide, isWhole) => {
        const file = raf(isWhole ? Whole : 10, jpeg);
        const source = await read(file, Raf, largestSide);
        if (isWhole && largestSide >= 12) {
          expect(source).toMatchObject({
            kind: "sensor",
            sensor: { width: 12 },
          });
          return;
        }
        if (source.kind !== "bitmap") throw new Error("Not the JPEG");
        const bytes = await (source.bitmap as unknown as Blob).arrayBuffer();
        expect(new Uint8Array(bytes)).toEqual(jpeg);
      }),
    );
  });

  it("says why a RAW photo is shown with less than its file holds", async () => {
    const jpeg = jpegTurned(1);
    const size = { width: 32, height: 6, data: new Uint16Array(32 * 6) };
    const arw = (change: Partial<ArwFixture>) => {
      const bytes = buildArw({
        ...{ ...size, storage: "uncompressed", jpegs: [jpeg], ...change },
      });
      return { bytes, type: "image/x-sony-arw" };
    };
    const lens = [[ArwTag.light, [2, 32_767, 32_767]]] as const;
    const whole = arw({});
    const cut = { ...whole, bytes: whole.bytes.slice(0, -100) };
    for (const [file, largest, kind, shortfall] of [
      [whole, 32, "sensor", undefined],
      [whole, 31, "bitmap", "large"],
      [cut, 32, "bitmap", "damaged"],
      [arw({ lens }), 32, "sensor", "lens"],
      // Fewer bytes than any way to store them that is known here.
      [
        arw({ storage: "short", data: size.data.slice(80) }),
        32,
        "bitmap",
        "unknown",
      ],
    ] as const) {
      const source = await read(new Blob([file.bytes]), file.type, largest);
      expect(source).toMatchObject({ kind });
      expect(source.shortfall).toBe(shortfall);
    }
  });

  it("turns the sensor data as the camera says its JPEG is turned", async () => {
    const turns = { 1: 0, 6: 1, 3: 2, 8: 3 };
    for (const [orientation, quarterTurns] of Object.entries(turns)) {
      const file = raf(Whole, jpegTurned(Number(orientation)));
      expect(await read(file, Raf)).toMatchObject({ quarterTurns });
    }
    expect(await read(raf(Whole), Raf)).toMatchObject({ quarterTurns: 0 });
  });

  it("leaves other formats to the browser", async () => {
    const file = new Blob([new Uint8Array(4)]);
    for (const type of ["image/png", undefined]) {
      const bitmap = { kind: "bitmap", bitmap: file };
      expect(await read(file, type)).toEqual(bitmap);
    }
  });

  it("says so when a RAF has nothing it can read", async () => {
    await expect(read(raf(10), Raf)).rejects.toMatchObject({
      _tag: "UnreadablePhoto",
    });
  });
});
