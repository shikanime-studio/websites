import type { SensorImage, SensorProblem } from "./sensor/sensor";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildArw } from "../testings/arw";
import { buildRaf, XTrans } from "../testings/raf";
import { compressPixels } from "../testings/raf-compressed";
import { checkRaf } from "./raf/raf-check";
import { openRawImage } from "./raw";
import { checkRaw } from "./raw-check";

const [width, height] = [128, 96];
const crop = { x: 0, y: 0, width, height };
const data = new Uint16Array(width * height).fill(900);
const Arw = "image/x-sony-arw";
const Raf = "image/x-fujifilm-raf";

/** Where a RAF says where its header and its sensor data are. */
const [HeaderAt, CfaAt] = [92, 100];

const raf = { width, height, crop, data, black: 512 } as const;
const whiteBalance = [300, 300, 300] as const;
const pixels = { width, height, bits: 14, data, pattern: XTrans };

/** One of each way in which cameras store what the sensor saw. */
const files = [
  ...(["uncompressed", "short", "lossless"] as const).map((storage) => ({
    mimeType: Arw,
    bytes: buildArw({ width, height, data, storage }),
  })),
  {
    mimeType: Arw,
    bytes: buildArw({
      ...{ width, height, storage: "compressed" },
      data: data.map((value) => value / 2),
    }),
  },
  ...[
    {},
    { packed: "low" } as const,
    { packed: "high" } as const,
    { pattern: XTrans },
    {
      pattern: XTrans,
      compressed: compressPixels({ ...pixels, isXTrans: true }),
    },
  ].map((options) => ({
    mimeType: Raf,
    bytes: buildRaf({ ...raf, whiteBalance, ...options }),
  })),
];
const anyFile = fc.constantFrom(...files);

interface Photo {
  readonly mimeType: string;
  readonly bytes: Uint8Array<ArrayBuffer>;
}

/** What the check says, and what comes of reading all of it. */
async function both({ mimeType, bytes }: Photo): Promise<{
  readonly told: SensorProblem | null;
  readonly read: Result.Result<SensorImage, SensorProblem>;
}> {
  const source = { file: new File([bytes], "photo"), mimeType };
  const told = await Effect.runPromise(checkRaw(source));
  const raw = await Effect.runPromise(openRawImage(source));
  return { told, read: raw!.readSensor() };
}

describe("checkRaw", () => {
  it("says nothing of photos that can be read", async () => {
    await fc.assert(
      fc.asyncProperty(anyFile, async (photo) => {
        const { told, read } = await both(photo);
        expect(told).toBeNull();
        expect(Result.isSuccess(read)).toBe(true);
      }),
    );
  });

  it("finds that the end of a file is missing", async () => {
    // Less is only room between the parts of a file.
    const cut = fc.integer({ min: 4, max: 200 });
    // Of tiles, only reading them tells.
    const plain = files.filter((_, at) => at !== 2);
    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...plain), cut, async (photo, less) => {
        const { told } = await both({
          ...photo,
          bytes: photo.bytes.slice(0, -less),
        });
        expect(told).toBe("malformed");
      }),
    );
  });

  it("finds pixels that sit on a diagonal", async () => {
    const layout = [2, 3, 1, 0] as const;
    const bytes = buildRaf({ ...raf, whiteBalance, layout });
    const { told, read } = await both({ mimeType: Raf, bytes });
    expect(told).toBe("diagonal");
    expect(read).toEqual(Result.fail("diagonal"));
  });

  it("finds that a RAF doesn't say what is needed of its pixels", async () => {
    // Where the tags of the directory, width, height, place and length are.
    const needed = fc.constantFrom(10, 34, 46, 82, 94);
    await fc.assert(
      fc.asyncProperty(needed, async (tagAt) => {
        const bytes = buildRaf({ ...raf, whiteBalance });
        const view = new DataView(bytes.buffer);
        view.setUint16(view.getUint32(CfaAt) + tagAt, 0);
        const { told, read } = await both({ mimeType: Raf, bytes });
        expect(told).toBe("malformed");
        expect(read).toEqual(Result.fail("malformed"));
      }),
    );
  });

  it("finds compressed pixels of another size than the file says", async () => {
    const compressed = compressPixels({ ...pixels, isXTrans: true });
    const wider = fc.integer({ min: width + 1, max: 0xffff });
    await fc.assert(
      fc.asyncProperty(wider, async (other) => {
        const options = { whiteBalance, pattern: XTrans, compressed };
        const bytes = buildRaf({ ...raf, ...options, width: other });
        const { told, read } = await both({ mimeType: Raf, bytes });
        expect(told).toBe("malformed");
        expect(read).toEqual(Result.fail("malformed"));
      }),
    );
  });

  it("reads little of a RAF, however long it says its parts are", async () => {
    const long = fc.integer({ min: 1, max: 0xffffffff });
    await fc.assert(
      fc.asyncProperty(long, long, async (headerLength, cfaLength) => {
        const bytes = buildRaf({ ...raf, whiteBalance });
        const view = new DataView(bytes.buffer);
        view.setUint32(HeaderAt + 4, headerLength);
        view.setUint32(CfaAt + 4, cfaLength);
        const read = ({ start, end }: { start: number; end: number }) => {
          expect(end - start).toBeLessThanOrEqual(1 << 16);
          return Effect.succeed(new DataView(bytes.slice(start, end).buffer));
        };
        await Effect.runPromise(checkRaf(read, 2 ** 40));
      }),
    );
  });

  it("never warns of a photo that can be read, whatever the damage", async () => {
    const damage = fc.array(fc.tuple(fc.nat(700), fc.nat(0xff)), {
      maxLength: 4,
    });
    await fc.assert(
      fc.asyncProperty(anyFile, damage, async ({ mimeType, bytes }, all) => {
        const damaged = bytes.slice();
        for (const [at, value] of all) damaged[at % bytes.length] = value;
        const { told, read } = await both({ mimeType, bytes: damaged });
        if (told !== null) expect(Result.isFailure(read)).toBe(true);
      }),
      { numRuns: 300 },
    );
  });
});
