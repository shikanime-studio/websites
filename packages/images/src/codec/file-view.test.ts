import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validate } from "./analysis";
import { analyze, analyzeJpeg, analyzeTiff } from "./analyze";
import { AsciiExifType, ShortExifType } from "./exif";
import { addRange, FileDataView } from "./file-view";
import { JpegDataView } from "./img";
import { createMemoryStore, moveBytes } from "./store";

const photo = new Uint8Array(
  readFileSync(
    new URL(
      "../../../../apps/fade/e2e/fixtures/_DSC0385.JPG",
      import.meta.url,
    ),
  ),
);

/** A store that records what is written to it. */
function spyStore(bytes: Uint8Array) {
  const store = createMemoryStore(bytes);
  const writes: Array<[number, number]> = [];
  return {
    writes,
    store: {
      ...store,
      write: (
        buffer: Uint8Array<ArrayBuffer>,
        options: { at: number },
      ) => {
        writes.push([options.at, buffer.length]);
        return store.write(buffer, options);
      },
    },
  };
}

function openPhoto() {
  const { store, writes } = spyStore(photo);
  const view = new FileDataView(store);
  view.setAnalysis(analyzeJpeg(view));
  return { view, writes };
}

/** Every getter and setter, looked up by name. */
type Accessors = Record<
  string,
  (offset: number, ...rest: unknown[]) => unknown
>;

const contents = (view: FileDataView) => view.getBytes(0, view.byteLength);

/** Little-endian TIFF with an artist, an orientation and an inline copyright. */
function tiff(): Uint8Array {
  const bytes = new Uint8Array(64);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0x4949, true);
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true);
  view.setUint16(8, 3, true);
  const entry = (at: number, tag: number, type: number, count: number) => {
    view.setUint16(at, tag, true);
    view.setUint16(at + 2, type, true);
    view.setUint32(at + 4, count, true);
  };
  entry(10, 0x0112, ShortExifType, 1);
  view.setUint16(18, 6, true);
  entry(22, 0x013b, AsciiExifType, 5);
  view.setUint32(30, 50, true);
  entry(34, 0x8298, AsciiExifType, 3);
  bytes.set(new TextEncoder().encode("me"), 42);
  bytes.set(new TextEncoder().encode("Anna"), 50);
  return bytes;
}

describe("the native DataView contract", () => {
  const cases = [
    ["Int8", -5],
    ["Uint8", 250],
    ["Int16", -300],
    ["Uint16", 65000],
    ["Int32", -70000],
    ["Uint32", 4000000000],
    ["Float32", 1.5],
    ["Float64", Math.PI],
    ["BigInt64", -9n],
    ["BigUint64", 9n],
  ] as const;

  it.each(cases)("get%s and set%s match in both byte orders", (type, value) => {
    for (const le of [undefined, false, true]) {
      const bytes = new Uint8Array(16);
      const native = new DataView(bytes.buffer) as unknown as Accessors;
      const view = new FileDataView(createMemoryStore(new Uint8Array(16)));
      const file = view as unknown as Accessors;
      native[`set${type}`]!(3, value, le);
      file[`set${type}`]!(3, value, le);
      expect(contents(view)).toEqual(bytes);
      expect(file[`get${type}`]!(3, le)).toBe(native[`get${type}`]!(3, le));
    }
  });

  it("throws a RangeError out of bounds and never grows the file", () => {
    const view = new FileDataView(createMemoryStore(new Uint8Array(4)));
    expect(() => view.getUint32(1)).toThrow(RangeError);
    expect(() => view.getUint8(-1)).toThrow(RangeError);
    expect(() => view.setUint32(2, 1)).toThrow(RangeError);
    expect(view.byteLength).toBe(4);
    expect(view.dirty).toEqual([]);
  });
});

describe("moveBytes", () => {
  it("survives overlap in both directions, across chunks", () => {
    const size = 2.5 * 1024 * 1024;
    const source = Uint8Array.from({ length: size }, (_, i) => (i * 7) % 251);
    for (const [from, to] of [
      [0, 100],
      [100, 0],
    ] as const) {
      const store = createMemoryStore(source);
      moveBytes(store, from, to, size - 100);
      const moved = new Uint8Array(size - 100);
      store.read(moved, { at: to });
      expect(
        Buffer.compare(moved, source.subarray(from, from + size - 100)),
      ).toBe(0);
    }
  });
});

describe("addRange", () => {
  it("keeps ranges sorted and joins the ones that touch", () => {
    let ranges = addRange([], { start: 10, end: 20 });
    ranges = addRange(ranges, { start: 0, end: 5 });
    expect(ranges).toEqual([
      { start: 0, end: 5 },
      { start: 10, end: 20 },
    ]);
    expect(addRange(ranges, { start: 5, end: 10 })).toEqual([
      { start: 0, end: 20 },
    ]);
  });
});

describe("a real JPEG", () => {
  it("maps its EXIF to a sound analysis", () => {
    const { view } = openPhoto();
    expect(validate(view.analysis!)).toEqual([]);
    expect(view.getField("model")).toBe(
      new JpegDataView(photo.buffer)
        .getExif()!
        .getTagEntries()
        .find((tag) => tag.tagId === 0x0110)!.value,
    );
  });

  it("writes only the value's own bytes when it fits", () => {
    const { view, writes } = openPhoto();
    const { offset, reserved } = view.analysis!.fields.get("model")!;
    expect(view.setField("model", "X")._tag).toBe("ok");
    expect(writes).toEqual([[offset, reserved]]);
    expect(view.dirty).toEqual([{ start: offset, end: offset + reserved }]);
    expect(view.byteLength).toBe(photo.length);
  });

  it("grows a value and leaves every other tag and the image alone", () => {
    const { view } = openPhoto();
    const exif = view.analysis!.segments.find(({ id }) => id === "exif")!;
    const end = exif.start + exif.length;
    const before = new JpegDataView(photo.buffer).getExif()!.getTagEntries();
    const value = "A camera name that is far longer than the original one";

    expect(view.setField("model", value)._tag).toBe("relocated");
    const after = contents(view);
    const grown = after.length - photo.length;
    expect(after.subarray(end + grown)).toEqual(photo.subarray(end));
    expect(new JpegDataView(after.buffer).getExif()!.getTagEntries()).toEqual(
      before.map((tag) => (tag.tagId === 0x0110 ? { ...tag, value } : tag)),
    );
    // The map followed the move: it equals one built from the new file.
    expect(view.analysis).toEqual(analyzeJpeg(view));

    // There is now room to keep typing without moving anything.
    expect(view.setField("model", `${value}!`)._tag).toBe("ok");
  });

  it("refuses to outgrow the 64 KiB segment and changes nothing", () => {
    const { view } = openPhoto();
    const result = view.setField("model", "x".repeat(30000));
    expect(result._tag).toBe("needsRelocation");
    expect(contents(view)).toEqual(photo);
    expect(view.dirty).toEqual([]);
  });
});

describe("a TIFF", () => {
  it("rewrites numbers in place and appends longer text at the end", () => {
    const view = new FileDataView(createMemoryStore(tiff()));
    view.setAnalysis(analyzeTiff(view));
    expect(validate(view.analysis!)).toEqual([]);
    expect(view.getField("orientation")).toBe(6);
    expect(view.getField("copyright")).toBe("me");

    expect(view.setField("orientation", 1)._tag).toBe("ok");
    expect(view.setField("artist", "Anna-Maria")._tag).toBe("relocated");
    // A value stored inside its entry moves out, and its slot is the pointer.
    expect(view.setField("copyright", "me 2026")._tag).toBe("relocated");
    expect(view.dirty[0]).toEqual({ start: 18, end: 20 });

    view.setAnalysis(analyzeTiff(view));
    expect(view.getField("orientation")).toBe(1);
    expect(view.getField("artist")).toBe("Anna-Maria");
    expect(view.getField("copyright")).toBe("me 2026");
  });
});

describe("a RAF", () => {
  it("rewrites the embedded EXIF but refuses to move the sensor data", () => {
    const jpeg = photo.subarray(0, 60000);
    const bytes = new Uint8Array(200 + jpeg.length + 100);
    const header = new DataView(bytes.buffer);
    header.setUint32(84, 200);
    header.setUint32(88, jpeg.length);
    header.setUint32(100, 200 + jpeg.length);
    header.setUint32(104, 100);
    bytes.set(jpeg, 200);

    const view = new FileDataView(createMemoryStore(bytes));
    view.setAnalysis(analyze(view, "image/x-fujifilm-raf"));
    expect(view.setField("model", "X")._tag).toBe("ok");
    expect(view.getField("model")).toBe("X");
    expect(view.setField("model", "y".repeat(200))._tag).toBe(
      "needsRelocation",
    );
    expect(view.byteLength).toBe(bytes.length);
  });
});

describe("damaged files", () => {
  it("maps what it can and never throws", () => {
    for (let cut = 0; cut < 200; cut++) {
      const view = new DataView(photo.slice(0, cut).buffer);
      expect(analyzeJpeg(view).segments).toEqual([]);
    }
    const source = tiff();
    for (let at = 0; at < source.length; at++) {
      const bytes = source.slice();
      bytes[at] = 0xff;
      const analysis = analyzeTiff(new DataView(bytes.buffer));
      expect(validate(analysis)).toEqual([]);
    }
  });
});
