import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { joinLines, joinMarkedLines } from "./lines";

const wide = fc
  .array(fc.constantFrom(..."写真を送るアプリ、規約。（）ー"), { minLength: 1 })
  .map((letters) => letters.join(""));
const latin = fc.stringMatching(/^[a-z\d]{1,8}$/);

describe("the lines of a text", () => {
  it("are one in Japanese, wherever they were cut", async () => {
    await fc.assert(
      fc.property(fc.array(wide, { minLength: 1 }), (parts) => {
        expect(joinLines(parts.join("\n"))).toBe(parts.join(""));
      }),
    );
  });

  it("keep their blank beside a word in Latin letters", async () => {
    await fc.assert(
      fc.property(fc.array(latin, { minLength: 1 }), wide, (words, end) => {
        const text = [...words, end].join("\n");
        expect(joinLines(text)).toBe(text);
      }),
    );
  });

  it("are one around a bold word or a link too, but not between blocks", async () => {
    const piece = fc
      .tuple(fc.constantFrom("a", "em", "strong", ""), wide)
      .map(([name, text]) => (name ? `<${name}>${text}</${name}>` : text));
    await fc.assert(
      fc.property(fc.array(piece, { minLength: 2 }), wide, (pieces, end) => {
        const lines = pieces.flatMap((one) => [`<em>${one}</em>`, end]);
        expect(joinMarkedLines(lines.join("\n"))).toBe(lines.join(""));
        const blocks = lines.map((line) => `<p>${line}</p>`).join("\n");
        expect(joinMarkedLines(blocks)).toBe(blocks);
      }),
    );
  });
});
