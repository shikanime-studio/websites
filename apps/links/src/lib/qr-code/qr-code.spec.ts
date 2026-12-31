// @vitest-environment node
import { Option } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { bytesOf } from "./bytes";
import { times } from "./correction";
import { qrCodeOf } from "./qr-code";
import { roomOf, versionFor } from "./versions";

const rowsOf = (text: string) =>
  Option.map(qrCodeOf(text), ({ size, isDark }) =>
    Array.from({ length: size }, (_, y) =>
      Array.from({ length: size }, (_, x) => (isDark(x, y) ? "1" : "0")).join(
        "",
      ),
    ),
  );

/** Each row in hexadecimal, as another program that we don't use drew it. */
const drawnElsewhere = [
  "1fc9977f",
  "1043f141",
  "1753215d",
  "1755ee5d",
  "175a9f5d",
  "10583941",
  "1fd5557f",
  "1b4400",
  "17ceca7c",
  "bb79371",
  "11667ca0",
  "10a634a",
  "c7eca8c",
  "1a0613f1",
  "1a5d614c",
  "58664e2",
  "d4a080c",
  "180c9375",
  "12fef1b4",
  "16b08242",
  "13c97bf7",
  "19151f",
  "1fc9335c",
  "105f5712",
  "175b09f7",
  "175d4e0f",
  "1756f5fe",
  "104d11da",
  "1fd18aa4",
];

it("draws what other programs draw", () => {
  const rows = rowsOf("https://links.shikanime.studio/shikanime");
  expect(
    Option.map(rows, (all) =>
      all.map((row) => Number.parseInt(row, 2).toString(16)),
    ),
  ).toEqual(Option.some(drawnElsewhere));
});

const text = fc.string({ unit: "grapheme", maxLength: 60 });

it("takes any text that has room, and none that has not", async () => {
  await fc.assert(
    fc.property(fc.nat({ max: 230 }), (length) => {
      const code = qrCodeOf("a".repeat(length));
      expect(Option.isSome(code)).toBe(length <= 213);
    }),
    { numRuns: 20 },
  );
});

it("can be put right by whoever reads it", async () => {
  await fc.assert(
    fc.property(text, (said) => {
      const bytes = new TextEncoder().encode(said);
      const version = versionFor(bytes.length);
      fc.pre(version !== undefined);
      const all = bytesOf(bytes, version);
      expect(all).toHaveLength(version.bytes);
      const { blocks, correction } = version;
      const room = roomOf(version);
      const least = Math.floor(room / blocks);
      const longer = room % blocks;
      for (let block = 0; block < blocks; block++) {
        // The bytes of all blocks take turns, and the longer ones come last.
        const data = all
          .slice(0, least * blocks)
          .filter((_, at) => at % blocks === block);
        const last = block - (blocks - longer);
        if (last >= 0) data.push(all[least * blocks + last] ?? -1);
        const whole = [
          ...data,
          ...all.slice(room).filter((_, at) => at % blocks === block),
        ];
        // A block is right when these powers of 2 make a zero of it.
        let root = 1;
        for (let power = 0; power < correction; power++) {
          expect(whole.reduce((sum, byte) => times(sum, root) ^ byte, 0)).toBe(
            0,
          );
          root = times(root, 2);
        }
      }
    }),
    { numRuns: 40 },
  );
});

it("has a large square in three corners, for the camera to find", async () => {
  await fc.assert(
    fc.property(text, (said) => {
      const rows = Option.getOrThrow(rowsOf(said));
      const square = [
        "1111111",
        ...["1000001", "1011101", "1011101", "1011101", "1000001"],
        "1111111",
      ];
      const [top, bottom] = [rows.slice(0, 7), rows.slice(-7)];
      expect(top.map((row) => row.slice(0, 7))).toEqual(square);
      expect(top.map((row) => row.slice(-7))).toEqual(square);
      expect(bottom.map((row) => row.slice(0, 7))).toEqual(square);
    }),
    { numRuns: 20 },
  );
});
