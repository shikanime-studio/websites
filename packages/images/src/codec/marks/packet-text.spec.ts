import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyMarks, buildXmp, xmpStyle } from "../../testings/marks";
import { packetWith, putInPacket, textOfPacket } from "./packet-text";
import { changed } from "./write-notes";
import { encodeXmp } from "./write-xmp";
import { decodeXmp, readXmp } from "./xmp";

const name = {
  namespace: "https://fade.shikanime.studio/ns/1.0/",
  ...{ prefix: "fade", name: "edits" },
};
const json = fc.jsonValue({ stringUnit: "binary" }).map((value) =>
  // As an app would write it, with what XML can't hold said in letters.
  JSON.stringify(value).replace(
    /[\uFFFE\uFFFF]/g,
    (unit) => `\\u${unit.charCodeAt(0).toString(16)}`,
  ),
);
const packet = fc
  .tuple(anyMarks, xmpStyle)
  .map((given) => encodeXmp(buildXmp(...given)));

const put = (bytes: Uint8Array, text: string): Uint8Array => {
  const change = Result.getOrThrow(putInPacket(bytes, name, text));
  return change ? changed(bytes, change) : bytes;
};
const textOf = (bytes: Uint8Array) =>
  Result.getOrThrow(textOfPacket(bytes, name));
const others = (bytes: Uint8Array) => {
  const values = new Map(
    Result.getOrThrow(Result.flatMap(decodeXmp(bytes), readXmp)),
  );
  values.delete(name.namespace + name.name);
  return values;
};

describe("a text in a packet", () => {
  it("is there again, and all else stays as others wrote it", async () => {
    await fc.assert(
      fc.property(packet, json, json, (before, first, second) => {
        expect(textOf(before)).toBeNull();
        const once = put(before, first);
        const twice = put(once, second);
        expect([textOf(once), textOf(twice)]).toEqual([first, second]);
        expect(others(twice)).toEqual(others(before));
        expect(put(twice, first)).toEqual(once);
        expect(putInPacket(once, name, first)).toEqual(Result.succeed(null));
      }),
    );
  });

  it("makes a packet where there is none", async () => {
    await fc.assert(
      fc.property(json, (text) => {
        expect(textOf(Result.getOrThrow(packetWith(name, text)))).toBe(text);
      }),
    );
  });

  it("does not touch a packet that is damaged", async () => {
    await fc.assert(
      fc.property(packet, fc.integer({ min: 1, max: 9 }), (bytes, cut) => {
        const damaged = bytes.subarray(0, bytes.length - cut);
        const isWhole = Result.isSuccess(
          Result.flatMap(decodeXmp(damaged), readXmp),
        );
        const outcome = putInPacket(damaged, name, "{}");
        expect(Result.isSuccess(outcome)).toBe(isWhole);
      }),
    );
  });
});
