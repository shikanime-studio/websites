import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildArw } from "../../testings/arw";
import { ArwDataView, ArwTag } from "./arw";
import { readHiddenTags, withNoise } from "./arw-hidden";

const key = fc.nat(0x7fffffff);

describe("withNoise", () => {
  it("is the noise that LibRaw takes off", () => {
    const noise = new DataView(
      withNoise(new Uint8Array(1200), 305419896).buffer,
    );
    const at = (n: number) => noise.getUint32(n * 4);
    expect([0, 1, 2, 3].map(at)).toEqual([
      0x14c5e9bb, 0xa232dc7d, 0x9139894e, 0xa0f2c8af,
    ]);
    expect([296, 297, 298, 299].map(at)).toEqual([
      0xeee01e06, 0x85f9bd56, 0xf9461690, 0x04dd5282,
    ]);
  });

  it("takes off what it put on, and leaves the bytes it was given", async () => {
    await fc.assert(
      fc.property(fc.uint8Array(), key, (bytes, secret) => {
        const before = [...bytes];
        expect([...withNoise(withNoise(bytes, secret), secret)]).toEqual(
          before,
        );
        expect([...bytes]).toEqual(before);
      }),
    );
  });
});

describe("readHiddenTags", () => {
  const photo = {
    ...{ width: 32, height: 2, data: new Uint16Array(64) },
    storage: "uncompressed",
  } as const;
  const read = (bytes: Uint8Array<ArrayBuffer>) => {
    const view = new ArwDataView(bytes.buffer);
    return readHiddenTags(view, view.getMainTags());
  };

  it("finds the levels of older cameras", async () => {
    await fc.assert(
      fc.property(key, fc.nat(4096), (hiddenKey, black) => {
        const tags = read(buildArw({ ...photo, hiddenKey, black }));
        expect(tags.get(ArwTag.black)).toEqual([black, black, black, black]);
        expect(tags.get(ArwTag.balance)).toEqual([2048, 1024, 1024, 2048]);
      }),
    );
  });

  it("finds none in newer ones", () => {
    expect(read(buildArw(photo)).size).toBe(0);
  });
});
