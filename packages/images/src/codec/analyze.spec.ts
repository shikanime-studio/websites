import type { TiffFixture } from "./exif/exif-fixture";
import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { validate } from "./analysis";
import {
  analyze,
  analyzeArw,
  analyzeJpeg,
  analyzeRaf,
  analyzeTiff,
} from "./analyze";
import { buildTiff, wrapJpeg } from "./exif/exif-fixture";
import { FileDataView } from "./file-view";
import { JpegDataView } from "./img";
import { read } from "./mutate";
import { createMemoryStore } from "./store";

const Fixtures = "../../../../apps/fade/tests/e2e/fixtures/";
const photo = new Uint8Array(
  readFileSync(new URL(`${Fixtures}_DSC0385.JPG`, import.meta.url)),
);

const viewOf = (bytes: Uint8Array) =>
  new DataView(new Uint8Array(bytes).buffer);

const word = fc.string({ unit: "grapheme-ascii", maxLength: 40 });
const tiff: fc.Arbitrary<TiffFixture> = fc.record({
  littleEndian: fc.boolean(),
  entries: fc.tuple(
    fc.record({ tag: fc.constant(0x0110), value: word }),
    fc.record({ tag: fc.constant(0x0112), value: fc.nat(0xffff) }),
    // A tag no edit can name.
    fc.record({ tag: fc.constant(0xc4a5), value: word }),
  ),
  nested: fc.tuple(fc.record({ tag: fc.constant(0xa434), value: word })),
});

/** A RAF header in front of a JPEG, and sensor data after it. */
function raf(jpeg: Uint8Array): Uint8Array {
  const Header = 200;
  const bytes = new Uint8Array(Header + jpeg.length + 100);
  const view = new DataView(bytes.buffer);
  view.setUint32(84, Header);
  view.setUint32(88, jpeg.length);
  view.setUint32(100, Header + jpeg.length);
  view.setUint32(104, 100);
  bytes.set(jpeg, Header);
  return bytes;
}

const containers = [
  ["image/tiff", (bytes: Uint8Array) => bytes],
  ["image/x-sony-arw", (bytes: Uint8Array) => bytes],
  ["image/jpeg", (bytes: Uint8Array) => wrapJpeg(bytes)],
  ["image/x-fujifilm-raf", (bytes: Uint8Array) => raf(wrapJpeg(bytes))],
] as const;

describe.each(containers)("a map of %s", (mimeType, wrap) => {
  it("is sound, and leads to the value of each tag it names", async () => {
    await fc.assert(
      fc.property(tiff, (fixture) => {
        const view = viewOf(wrap(buildTiff(fixture)));
        const analysis = analyze(view, mimeType)!;
        expect(validate(analysis)).toEqual([]);
        const [model, orientation] = fixture.entries;
        expect(read(view, analysis, "model")).toBe(model!.value);
        expect(read(view, analysis, "orientation")).toBe(orientation!.value);
        expect(read(view, analysis, "lensModel")).toBe(
          fixture.nested![0]!.value,
        );
        expect(analysis.fields.has("artist")).toBe(false);
      }),
    );
  });

  it("stays sound for any damage, and never throws", async () => {
    const damage = fc.array(fc.tuple(fc.nat(), fc.nat(0xff)), { maxLength: 8 });
    await fc.assert(
      fc.property(tiff, damage, fc.nat(), (fixture, changes, cut) => {
        const bytes = wrap(buildTiff(fixture));
        for (const [at, value] of changes) bytes[at % bytes.length] = value;
        const size = cut % (bytes.length + 1);
        for (const damaged of [bytes, bytes.subarray(0, size)]) {
          const analysis = analyze(viewOf(damaged), mimeType)!;
          const problems = validate(analysis);
          // A RAF header may itself lie; `plan` refuses to use such a map.
          const others = problems.filter(
            (p) => !/^segment (?:jpeg|cfa)/.test(p),
          );
          expect(others).toEqual([]);
        }
      }),
      { numRuns: 500 },
    );
  });
});

describe("analyzeJpeg", () => {
  it("agrees with the EXIF reader on a real photo", () => {
    const view = viewOf(photo);
    const analysis = analyzeJpeg(view);
    expect(validate(analysis)).toEqual([]);
    const tags = new JpegDataView(photo.buffer).getExif()!.getTagEntries();
    const model = tags.find(({ tagId }) => tagId === 0x0110)!.value;
    expect(read(view, analysis, "model")).toBe(model);
  });

  it("lets a value grow, and leaves other tags and the image alone", async () => {
    const text = fc.string({ unit: "grapheme-ascii", maxLength: 300 });
    const before = new JpegDataView(photo.buffer).getExif()!.getTagEntries();
    const exif = analyzeJpeg(viewOf(photo)).segments[0]!;
    const end = exif.start + exif.length;
    await fc.assert(
      fc.property(text, (typed) => {
        const value = typed.trim();
        const view = new FileDataView(createMemoryStore(photo));
        view.setAnalysis(analyzeJpeg(view));
        view.setField("model", value);
        const after = view.getBytes(0, view.byteLength);
        const grown = after.length - photo.length;
        const image = after.subarray(end + grown);
        const tail = photo.subarray(end);
        expect(image).toHaveLength(tail.length);
        expect(image.every((byte, i) => byte === tail[i])).toBe(true);
        expect(
          new JpegDataView(after.buffer).getExif()!.getTagEntries(),
        ).toEqual(
          before.map((tag) => (tag.tagId === 0x0110 ? { ...tag, value } : tag)),
        );
        expect(view.analysis).toEqual(analyzeJpeg(view));
      }),
      { numRuns: 10 },
    );
  });

  it("does not outgrow the 64 KiB a segment can have", () => {
    const view = new FileDataView(createMemoryStore(photo));
    view.setAnalysis(analyzeJpeg(view));
    expect(view.setField("model", "x".repeat(0x10000))._tag).toBe(
      "needsRelocation",
    );
    expect(view.dirty).toEqual([]);
  });
});

describe("analyzeArw", () => {
  it("lets no value move the sensor data", () => {
    const entries = [{ tag: 0x0110, value: "ILCE-7M4" }];
    const bytes = buildTiff({ littleEndian: true, entries });
    const view = new FileDataView(createMemoryStore(bytes));
    view.setAnalysis(analyzeArw(view));
    expect(view.setField("model", "ILCE-7")._tag).toBe("ok");
    expect(view.setField("model", "ILCE-7M4 mark two")._tag).toBe(
      "needsRelocation",
    );
  });
});

describe("analyzeRaf", () => {
  it("lets no value move the sensor data", () => {
    const tags = {
      littleEndian: true,
      entries: [{ tag: 0x0110, value: "X-T4" }],
    };
    const bytes = raf(wrapJpeg(buildTiff(tags)));
    const view = new FileDataView(createMemoryStore(bytes));
    view.setAnalysis(analyzeRaf(view));
    expect(view.setField("model", "X-E5")._tag).toBe("ok");
    expect(view.setField("model", "X-Pro3")._tag).toBe("needsRelocation");
    expect(view.getField("model")).toBe("X-E5");
    expect(view.byteLength).toBe(bytes.length);
  });
});

describe("analyzeTiff", () => {
  it("finds nothing in a file that is not one", () => {
    expect(analyzeTiff(viewOf(photo)).fields.size).toBe(0);
  });
});

describe("analyze", () => {
  it("maps nothing in formats that cannot be written", () => {
    for (const mimeType of ["image/png", "image/webp", undefined]) {
      expect(analyze(viewOf(photo), mimeType)).toBeNull();
    }
  });
});
