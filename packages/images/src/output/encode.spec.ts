import type { SaidDetails } from "../codec/details/details";
import type { Place } from "../codec/details/place";
import type { EditedAt } from "../testings/drawing";
import type { Vector } from "./color-space";
import type { ExportOptions, SettledOptions } from "./formats";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { initSync, JxlImage } from "jxl-oxide-wasm";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { readPng } from "../../../encoders/src/testings/png";
import { programAt } from "../../../encoders/src/testings/programs";
import { NoDetails } from "../codec/details/details";
import { detailsInExif } from "../codec/details/exif-details";
import { detailsOfPacket } from "../codec/details/read-details";
import { ModelTagId } from "../codec/exif/exif";
import { readExif } from "../codec/exif/exif-read";
import { anySaid } from "../testings/details";
import { drawingOf } from "../testings/drawing";
import { wrapJpeg } from "../testings/exif";
import { anyOptions } from "../testings/formats";
import { fetchFromDisk } from "../testings/programs";
import { readTiff } from "../testings/tiff";
import { plainWebp } from "../testings/webp";
import { colorSpaces, fromSrgb, transform } from "./color-space";
import { canHaveOpacity, distanceOf, encodeDrawing } from "./encode";
import { settleOptions } from "./formats";

beforeAll(async () => {
  initSync({ module: await programAt("jxl-oxide-wasm/module.wasm") });
});
beforeEach(() => void vi.stubGlobal("fetch", fetchFromDisk));
afterEach(() => void vi.unstubAllGlobals());

const Artist = 0x013b;
const tags = [
  { tagId: ModelTagId, value: "X-T4" },
  { tagId: Artist, value: "Someone" },
];
const Resolution = new Set([282, 283, 296]);
const resolutionTagsOf = (value: number) => [
  { tagId: 282, value },
  { tagId: 283, value },
  { tagId: 296, value: 2 },
];
const level = fc.double({ min: 0, max: 1, noNaN: true });
/** As edits leave it: also brighter than white. */
const edited = fc.double({ min: 0, max: 2, noNaN: true });

/** A small photo, with a few colors one after the other. */
const photo = fc
  .record({
    width: fc.integer({ min: 1, max: 7 }),
    height: fc.integer({ min: 1, max: 7 }),
    colors: fc.array(fc.tuple(edited, edited, edited, level), {
      ...{ minLength: 1, maxLength: 6 },
    }),
  })
  .map(({ width, height, colors }) => {
    const colorAt: EditedAt = (x, y) =>
      colors[(y * width + x) % colors.length]!;
    return { width, height, colorAt };
  });

const bytesOf = async (file: Blob) => new Uint8Array(await file.arrayBuffer());

const decodeSrgb = (v: number) =>
  v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;

/** The standard's way from a number of PQ to nits. */
const nitsOf = (n: number) => {
  const p = n ** (1 / 78.84375);
  const top = Math.max(p - 0.8359375, 0);
  return 10_000 * (top / (18.8515625 - 18.6875 * p)) ** (1 / 0.1593017578125);
};

/** What the numbers of a file stand for, where white is 1. */
const lightOf = (options: SettledOptions, value: number): number => {
  if (options.range === "high") {
    return options.type === "image/tiff" ? value : nitsOf(value) / 203;
  }
  const { curve } = colorSpaces[options.space];
  return curve === "srgb" ? decodeSrgb(value) : value ** curve.gamma;
};

const encode = (
  {
    width,
    height,
    colorAt,
  }: { width: number; height: number; colorAt: EditedAt },
  options: SettledOptions,
  hasOpacity: boolean,
  details?: SaidDetails,
) =>
  encodeDrawing(drawingOf(width, height, colorAt), options, {
    // The original's own resolution stays behind.
    ...{ tags: [...resolutionTagsOf(71), ...tags], hasOpacity },
    details,
  });

/** The numbers of a file from 0 to 1, or more in one of fractions. */
async function read(file: Blob) {
  const bytes = await bytesOf(file);
  if (file.type === "image/tiff") {
    const tiff = await readTiff(file);
    const view = new DataView(tiff.bytes.buffer);
    const size = tiff.depth / 8;
    const values = Array.from({ length: tiff.bytes.length / size }, (_, i) => {
      if (size === 1) return tiff.bytes[i]! / 0xff;
      return size === 2
        ? view.getUint16(i * 2) / 0xffff
        : view.getFloat32(i * 4);
    });
    return { ...tiff, values };
  }
  let picture = bytes;
  if (file.type === "image/jxl") {
    const image = new JxlImage();
    image.feedBytes(bytes);
    image.tryInit();
    picture = new Uint8Array(image.render().encodeToPng());
  }
  const png = readPng(picture);
  return { ...png, values: png.values.map((value) => value / 0xffff) };
}

describe("encodeDrawing", () => {
  it("has the light of the drawing, in the colors of the file", async () => {
    const lossless = anyOptions
      .filter(({ type }) => /tiff|png|jxl/.test(type))
      .map((options): ExportOptions => ({ ...options, loss: "none" }));
    await fc.assert(
      fc.property(
        lossless,
        photo,
        fc.boolean(),
        async (asked, it, hasOpacity) => {
          const options = settleOptions(asked);
          const file = await Effect.runPromise(encode(it, options, hasOpacity));
          expect(file.type).toBe(options.type);
          const { width, height, channels, values } = await read(file);
          expect([width, height]).toEqual([it.width, it.height]);
          expect(channels).toBe(hasOpacity ? 4 : 3);

          const most = options.range === "high" ? 2 ** options.headroom : 1;
          const step = 1 / (2 ** Math.min(options.depth, 16) - 1);
          for (let i = 0; i < width * height; i++) {
            const [r, g, b, opacity] = it.colorAt(
              ...([i % width, Math.floor(i / width)] as const),
            );
            const source: Vector = [
              decodeSrgb(r),
              decodeSrgb(g),
              decodeSrgb(b),
            ];
            const light = transform(fromSrgb(options.space), source);
            light.forEach((value, channel) => {
              const found = values[i * channels + channel]!;
              const wanted = Math.min(most, Math.max(0, value));
              // The two closest numbers that the file could have.
              const low = lightOf(options, Math.max(0, found - step));
              const high = lightOf(options, found + step);
              expect(wanted).toBeGreaterThanOrEqual(low * 0.999 - 1e-5);
              expect(wanted).toBeLessThanOrEqual(high * 1.001 + 1e-5);
            });
            if (hasOpacity) {
              const found = values[i * channels + 3]!;
              expect(Math.abs(found - opacity)).toBeLessThanOrEqual(step);
            }
          }
        },
      ),
      { numRuns: 60 },
    );
  });

  it("says as much of the camera as was asked for, in every format", async () => {
    stubCanvas(["image/jpeg", "image/webp"]);
    await fc.assert(
      fc.property(anyOptions, photo, async (asked, it) => {
        const options = settleOptions(asked);
        const file = await Effect.runPromise(encode(it, options, false));
        expect(file.type).toBe(options.type);
        const text = String.fromCharCode(...(await bytesOf(file)));
        const { notes } = options;
        const isAll = notes === "all" || notes === "place";
        expect(text.includes("X-T4\0")).toBe(isAll);
        expect(text.includes("Someone\0")).toBe(notes !== "none");
        if (options.type !== "image/tiff") return;
        const found = await Effect.runPromise(
          readExif({ file, mimeType: options.type }),
        );
        const written = found.filter(({ tagId }) => Resolution.has(tagId));
        expect(written).toEqual(resolutionTagsOf(options.resolution));
      }),
      { numRuns: 40 },
    );
  });
});

/** What a file says by itself, in XMP and in EXIF, wherever they are in it. */
function saidIn(file: Uint8Array<ArrayBuffer>) {
  const text = new TextDecoder("latin1").decode(file);
  const [from, to] = [text.indexOf("<x:xmpmeta"), text.indexOf("</x:xmpmeta>")];
  const packet = file.subarray(from, to + "</x:xmpmeta>".length);
  // A TIFF is that itself.
  const exif = text.startsWith("MM") ? 0 : text.indexOf("MM\0*");
  return {
    inXmp: from < 0 ? {} : Result.getOrThrow(detailsOfPacket(packet)),
    inExif: exif < 0 ? {} : detailsInExif(file.subarray(exif)),
  };
}

const near = ({ latitude, longitude }: Place) => ({
  latitude: expect.closeTo(latitude, 5),
  longitude: expect.closeTo(longitude, 5),
});
const Rights = new Set(["author", "copyright"]);

describe("the details in a file", () => {
  it("are those that someone gave, and none of the photo's own", async () => {
    stubCanvas(["image/jpeg", "image/webp"]);
    await fc.assert(
      fc.property(anyOptions, photo, anySaid, async (asked, it, given) => {
        const options = settleOptions(asked);
        const details = { ...NoDetails, ...given };
        const made = await Effect.runPromise(
          encode(it, options, false, details),
        );
        const file = await bytesOf(made);
        const { inXmp, inExif } = saidIn(file);
        const { notes } = options;
        const isAll = notes === "all" || notes === "place";
        const place = notes === "place" ? details.place : null;
        const rest = Object.fromEntries(
          Object.entries({ ...details, place: null }).filter(
            ([key, value]) =>
              value !== null &&
              value.length !== 0 &&
              (isAll || (notes === "rights" && Rights.has(key))),
          ),
        );
        expect(inXmp).toEqual({
          ...rest,
          ...(place && { place: near(place) }),
        });
        // What only the photo itself said is gone, as someone took it out.
        expect(inExif.author ?? "").toBe(rest.author ?? "");
        expect(inExif.copyright ?? "").toBe(rest.copyright ?? "");
        expect(inExif.takenAt ?? "").toBe(rest.takenAt ?? "");
        // A TIFF has no such directory, and says it in XMP.
        const isTiff = options.type === "image/tiff";
        expect(inExif.place ?? null).toEqual(
          place && !isTiff ? near(place) : null,
        );
      }),
      { numRuns: 100 },
    );
  });
});

/** A browser that writes some formats, and a PNG in place of the others. */
function stubCanvas(known: readonly string[]) {
  const asked: unknown[] = [];
  vi.stubGlobal(
    "ImageData",
    class {
      height: number;
      constructor(bytes: Uint8ClampedArray, width: number) {
        this.height = bytes.length / 4 / width;
      }
    },
  );
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      getContext = () => ({ putImageData: () => {} });
      convertToBlob = async (options: { type: string }) => {
        asked.push(options);
        const type = known.includes(options.type) ? options.type : "image/png";
        const file =
          type === "image/webp"
            ? plainWebp(new Uint8Array(9))
            : new Uint8Array(wrapJpeg(new Uint8Array(0)));
        return new Blob([file], { type });
      };
    },
  );
  return asked;
}

describe("what the browser encodes", () => {
  const throughCanvas = ["image/jpeg", "image/webp"] as const;

  it("is the format asked for, or fails", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...throughCanvas),
        fc.subarray([...throughCanvas]),
        level,
        photo,
        fc.integer({ min: 1, max: 9999 }),
        async (type, known, quality, it, resolution) => {
          const asked = stubCanvas(known);
          const options = settleOptions({ type, quality, resolution });
          const result = await Effect.runPromise(
            Effect.result(encode(it, options, false)),
          );
          expect(asked).toHaveLength(1);
          expect(asked[0]).toMatchObject({ type, quality });
          if (result._tag === "Failure") {
            expect(known).not.toContain(type);
            expect(result.failure._tag).toBe("DrawFailed");
            return;
          }
          expect(known).toContain(type);
          expect(result.success.type).toBe(type);
          if (type !== "image/jpeg") return;
          const source = { file: result.success, mimeType: type };
          const found = await Effect.runPromise(readExif(source));
          expect(found).toEqual(expect.arrayContaining(tags));
          expect(found.filter(({ tagId }) => Resolution.has(tagId))).toEqual(
            resolutionTagsOf(resolution),
          );
        },
      ),
    );
  });
});

describe("distanceOf", () => {
  it("is closer to the original for a higher quality", async () => {
    await fc.assert(
      fc.property(level, level, (a, b) => {
        const [low, high] = [Math.min(a, b), Math.max(a, b)];
        expect(distanceOf(high)).toBeLessThanOrEqual(distanceOf(low) + 1e-9);
        expect(distanceOf(high)).toBeGreaterThan(0);
        expect(distanceOf(low)).toBeLessThanOrEqual(25);
      }),
    );
  });
});

describe("canHaveOpacity", () => {
  it("is so for all but what cameras write", () => {
    const types = [
      "image/jpeg",
      "image/x-fujifilm-raf",
      "image/png",
      undefined,
    ];
    expect(types.map((mimeType) => canHaveOpacity({ mimeType }))).toEqual([
      ...[false, false, true, true],
    ]);
  });
});
