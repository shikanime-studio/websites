import { Effect, Stream } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readPng } from "../../../encoders/src/png-fixture";
import { concat } from "./bytes";
import { encodePng } from "./png";
import { anyRows } from "./rows-fixture";

const bytes = fc
  .uint8Array({ minLength: 1, maxLength: 60 })
  .map((it) => new Uint8Array(it));

describe("encodePng", () => {
  it("loses nothing, however many rows come at a time", async () => {
    await fc.assert(
      fc.property(anyRows([8, 16]), async ({ parts, ...size }) => {
        const file = await Effect.runPromise(
          encodePng({
            ...{ ...size, rows: Stream.fromIterable(parts) },
            ...{ profile: null, codes: null, exif: null },
          }),
        );
        const read = readPng(new Uint8Array(await file.arrayBuffer()));
        expect(read).toMatchObject(size);
        expect(read.bytes).toEqual(concat(...parts));
        expect([...read.chunks.keys()]).toEqual(["IHDR", "IDAT", "IEND"]);
      }),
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
              profile: profile && { name: "Some space", bytes: profile },
            }),
          );
          const { chunks } = readPng(new Uint8Array(await file.arrayBuffer()));
          expect([...chunks.keys()]).toEqual([
            "IHDR",
            ...(codes ? ["cICP"] : []),
            ...(profile ? ["iCCP"] : []),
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
