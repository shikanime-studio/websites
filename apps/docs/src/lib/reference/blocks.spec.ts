import type { Block, Frame } from "./blocks";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { blocksOf } from "./blocks";

const name = fc.stringMatching(/^[A-Z][A-Za-z]{0,12}$/);
const frame = fc.constantFrom<Frame>("fit", "phone", "tall");
const text = fc.stringMatching(/^<p>[a-z ]{1,20}<\/p>$/);

const block: fc.Arbitrary<Block> = fc.oneof(
  text.map((html) => ({ kind: "text" as const, html })),
  fc.record({ kind: fc.constant("example" as const), name, frame }),
  fc.record({ kind: fc.constant("props" as const), name }),
  fc.record({ kind: fc.constant("drawing" as const), name }),
);

const code = (language: string, words: string) =>
  `<pre><code class="language-${language}">${words}\n</code></pre>`;

/** What the build makes of a page. */
const written = (one: Block): string => {
  switch (one.kind) {
    case "text":
      return one.html;
    case "example":
      return code(
        one.kind,
        one.frame === "fit" ? one.name : `${one.name} ${one.frame}`,
      );
    case "props":
    case "drawing":
      return code(one.kind, one.name);
  }
};

const isText = (one: Block | undefined) => one?.kind === "text";

/** Two pieces of text with nothing between them are one. */
const page = fc
  .array(block)
  .map((all) =>
    all.filter((one, index) => !isText(one) || !isText(all[index - 1])),
  );

describe("the parts of a page", () => {
  it("are the ones it was written with, in order", async () => {
    await fc.assert(
      fc.property(page, (blocks) => {
        expect(blocksOf(blocks.map(written).join(""))).toEqual(blocks);
      }),
    );
  });

  it("leave other code in the text", async () => {
    const other = fc.constantFrom(
      "ts",
      "mermaid",
      "examples",
      "prop",
      "drawings",
    );
    await fc.assert(
      fc.property(other, name, (language, words) => {
        const html = code(language, words);
        expect(blocksOf(html)).toEqual([{ kind: "text", html }]);
      }),
    );
  });

  it("refuse a frame that does not exist", async () => {
    const unknown = fc
      .stringMatching(/^[a-z]{1,8}$/)
      .filter((word) => !["fit", "phone", "tall"].includes(word));
    await fc.assert(
      fc.property(name, unknown, (of, word) => {
        expect(() => blocksOf(code("example", `${of} ${word}`))).toThrow(word);
      }),
    );
  });
});
