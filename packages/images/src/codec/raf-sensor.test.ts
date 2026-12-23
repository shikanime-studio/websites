import { describe, expect, it } from "vitest";
import { cameraToSrgb } from "./camera-color";
import { RafDataView } from "./raf";
import { buildRaf, XTrans } from "./raf-fixture";
import { readSensor } from "./raf-sensor";

const fixture = {
  width: 12,
  height: 12,
  crop: { x: 2, y: 4, width: 8, height: 6 },
  data: Uint16Array.from({ length: 144 }, (_, i) => 1000 + i),
  pattern: XTrans,
  black: 1022,
  whiteBalance: [300, 600, 450],
} as const;

const read = (bytes: Uint8Array<ArrayBuffer>) =>
  readSensor(new RafDataView(bytes.buffer));

describe("readSensor", () => {
  it("reads what a camera wrote", () => {
    const result = read(buildRaf(fixture));
    expect(result).toMatchObject({
      ok: true,
      image: {
        width: 12,
        height: 12,
        crop: fixture.crop,
        data: fixture.data,
        pattern: XTrans,
        black: 1022,
        white: 16383,
        whiteBalance: [2, 1, 1.5],
      },
    });
  });

  it("reads pixels that do not start on an even byte", () => {
    const odd = buildRaf({ ...fixture, jpeg: new Uint8Array(5) });
    const shifted = new Uint8Array(odd.length + 1);
    shifted.set(odd, 1);
    const result = readSensor(new RafDataView(shifted.buffer, 1));
    expect(result).toMatchObject({ ok: true, image: { data: fixture.data } });
  });

  it("recognises compressed data instead of drawing noise", () => {
    const result = read(buildRaf({ ...fixture, data: fixture.data.slice(50) }));
    expect(result).toEqual({ ok: false, reason: "compressed" });
  });

  it("rejects offsets that lead outside the file", () => {
    const bytes = buildRaf(fixture);
    const view = new DataView(bytes.buffer);
    const cfa = view.getUint32(100);
    view.setUint32(cfa + 4, 0xffffff, true);
    expect(read(bytes)).toEqual({ ok: false, reason: "malformed" });
    expect(read(new Uint8Array(200))).toEqual({
      ok: false,
      reason: "malformed",
    });
  });
});

describe("cameraToSrgb", () => {
  it("keeps gray gray, for a camera it knows and one it does not", () => {
    for (const model of ["X-T2", "X-T99"]) {
      const matrix = cameraToSrgb(model);
      for (const row of [0, 3, 6]) {
        const sum = matrix[row]! + matrix[row + 1]! + matrix[row + 2]!;
        expect(sum).toBeCloseTo(1, 6);
      }
      // Sensors see colors duller than they are.
      expect(matrix[0]).toBeGreaterThan(1);
    }
  });
});
