import { Effect, Result } from "effect";
import { describe, expect, it } from "vitest";
import { ArwDataView } from "./arw/arw";
import { buildArw } from "./arw/arw-fixture";
import { RafDataView } from "./raf/raf";
import { buildRaf } from "./raf/raf-fixture";
import { openRawImage } from "./raw";

const size = { width: 32, height: 6, data: new Uint16Array(32 * 6) };
const crop = { x: 0, y: 0, width: 32, height: 6 };
const raf = buildRaf({ ...size, crop, black: 0, whiteBalance: [1, 1, 1] });
const arw = buildArw({ ...size, storage: "uncompressed" });

const open = (bytes: Uint8Array<ArrayBuffer>, mimeType?: string) =>
  Effect.runPromise(openRawImage({ mimeType, file: new Blob([bytes]) }));

describe("openRawImage", () => {
  it.each([
    ["image/x-fujifilm-raf", raf, RafDataView],
    ["image/x-sony-arw", arw, ArwDataView],
  ])("reads the sensor of %s", async (mimeType, bytes, View) => {
    const raw = await open(bytes, mimeType);
    expect(raw?.view).toBeInstanceOf(View);
    expect(Result.getOrThrow(raw!.readSensor())).toMatchObject(size);
  });

  it.each(["image/jpeg", undefined])("leaves %s alone", async (mimeType) => {
    expect(await open(raf, mimeType)).toBeNull();
  });
});
