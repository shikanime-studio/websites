import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildArw } from "../../testings/arw";
import { buildTiff, wrapJpeg } from "../../testings/exif";
import { JpegDataView } from "../img";
import { readRawPreview } from "../preview";

const Orientation = 0x0112;
const photo = {
  ...{ width: 32, height: 64, data: new Uint16Array(2048) },
  storage: "uncompressed",
} as const;

/** JPEGs of all sizes, also so large that later directories are far away. */
const jpeg = fc
  .integer({ min: 4, max: 90_000 })
  .map((size) => Uint8Array.of(0xff, 0xd8, ...new Uint8Array(size - 2)));

const open = (bytes: Uint8Array<ArrayBuffer>, onRead?: (n: number) => void) => {
  const file = new Blob([bytes]);
  return Effect.runPromise(
    readRawPreview("image/x-sony-arw", ({ start, end }) =>
      Effect.sync(() => {
        const part = file.slice(start, end);
        onRead?.(part.size);
        return part;
      }),
    ),
  );
};

describe("findArwJpeg", () => {
  it("takes the largest JPEG, and loads little besides", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(jpeg, { minLength: 1, maxLength: 3 }),
        async (jpegs) => {
          let loaded = 0;
          const bytes = buildArw({ ...photo, jpegs });
          const preview = await open(bytes, (n) => (loaded += n));
          const largest = Math.max(...jpegs.map(({ length }) => length));
          expect(preview.type).toBe("image/jpeg");
          expect(preview.size).toBe(largest);
          // The head of the file, and a few directories.
          expect(loaded - largest).toBeLessThanOrEqual((1 << 16) + 3 * 4096);
        },
      ),
      { numRuns: 40 },
    );
  });

  it("turns it as the file says, unless the JPEG says so itself", async () => {
    const turn = fc.integer({ min: 1, max: 8 });
    const says = async (preview: Blob) => {
      const view = new JpegDataView(await preview.arrayBuffer());
      const tags = view.getExif()?.getTagEntries() ?? [];
      return tags.find(({ tagId }) => tagId === Orientation)?.value;
    };
    const plain = Uint8Array.of(0xff, 0xd8, 0xff, 0xda, 0, 2, 0xff, 0xd9);
    await fc.assert(
      fc.asyncProperty(turn, turn, async (orientation, own) => {
        const entries = [{ tag: Orientation, value: own }];
        const told = wrapJpeg(buildTiff({ littleEndian: true, entries }));
        const first = await open(
          buildArw({ ...photo, orientation, jpegs: [plain] }),
        );
        expect((await says(first)) ?? 1).toBe(orientation);
        const second = await open(
          buildArw({ ...photo, orientation, jpegs: [told] }),
        );
        expect(await says(second)).toBe(own);
      }),
    );
  });

  it("gives the JPEG or a clear failure, whatever the damage", async () => {
    const damage = fc.array(fc.tuple(fc.nat(400), fc.nat(0xff)), {
      maxLength: 8,
    });
    const whole = buildArw({
      ...photo,
      jpegs: [Uint8Array.of(0xff, 0xd8, 1), Uint8Array.of(0xff, 0xd8, 1, 2)],
    });
    await fc.assert(
      fc.asyncProperty(damage, fc.nat(), async (changes, cut) => {
        const bytes = whole.slice(0, whole.length - (cut % whole.length));
        for (const [at, value] of changes) bytes[at % bytes.length] = value;
        const result = await open(bytes).catch((error: unknown) => error);
        if (!(result instanceof Blob)) {
          expect(result).toMatchObject({ _tag: "UnreadablePhoto" });
        }
      }),
      { numRuns: 500 },
    );
  });
});
