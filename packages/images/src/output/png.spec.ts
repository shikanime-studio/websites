import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readPng } from "../../../encoders/src/testings/png";
import { anyRows } from "../testings/rows";
import { concat } from "./bytes";
import { encodePng } from "./png";

const bytes = fc
  .uint8Array({ minLength: 1, maxLength: 60 })
  .map((it) => new Uint8Array(it));

const dots = fc.integer({ min: 1, max: 9999 });

describe("encodePng", () => {
  it("loses nothing, however many rows come at a time", async () => {
    await fc.assert(
      fc.property(
        anyRows([8, 16]),
        dots,
        async ({ parts, ...size }, resolution) => {
          const file = await Effect.runPromise(
            encodePng({
              ...{ ...size, rows: Stream.fromIterable(parts) },
              ...{ profile: null, codes: null, exif: null, resolution },
            }),
          );
          const read = readPng(new Uint8Array(await file.arrayBuffer()));
          expect(read).toMatchObject(size);
          expect(read.bytes).toEqual(concat(...parts));
          expect([...read.chunks.keys()]).toEqual([
            "IHDR",
            "pHYs",
            "IDAT",
            "IEND",
          ]);
          const physical = new DataView(read.chunks.get("pHYs")!.buffer);
          const perInch = physical.getUint32(0) * 0.0254;
          expect(Math.abs(perInch - resolution)).toBeLessThan(0.02);
        },
      ),
    );
  });

  it("says what its colors are, before the photo", async () => {
    await fc.assert(
      fc.property(
        anyRows([8]),
        fc.option(bytes),
        fc.option(fc.tuple(fc.nat(255), fc.nat(255))),
        fc.option(bytes),
        async ({ parts, ...size }, profile, codes, exif) => {
          const file = await Effect.runPromise(
            encodePng({
              ...{ ...size, rows: Stream.fromIterable(parts), codes, exif },
              resolution: 300,
              profile: profile && { name: "Some space", bytes: profile },
            }),
          );
          const { chunks } = readPng(new Uint8Array(await file.arrayBuffer()));
          expect([...chunks.keys()]).toEqual([
            "IHDR",
            ...(codes ? ["cICP"] : []),
            ...(profile ? ["iCCP"] : []),
            "pHYs",
            ...(exif ? ["eXIf"] : []),
            ...["IDAT", "IEND"],
          ]);
          if (codes) expect([...chunks.get("cICP")!]).toEqual([...codes, 0, 1]);
          if (exif) expect(chunks.get("eXIf")).toEqual(exif);
        },
      ),
    );
  });
});
