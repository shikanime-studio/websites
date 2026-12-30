// @vitest-environment jsdom
import { globSync, readFileSync } from "node:fs";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drawDiagram } from "./diagrams";
import { saidIn, shownIn } from "./diagrams-fixture";

const files = globSync(["docs/**/*.md", "../../packages/*/README.md"]);
const written = files.flatMap((file) =>
  Array.from(
    readFileSync(file, "utf8").matchAll(/^```mermaid\n([\s\S]*?)^```$/gm),
    ([, source = ""], index) => ({
      name: `${file}, ${String(index + 1)}`,
      source,
    }),
  ),
);

const word = fc.stringMatching(/^[a-z]{2,8}$/);
const label = fc
  .array(word, { minLength: 1, maxLength: 3 })
  .map((some) => some.join(" "));
/** Names that mean nothing to Mermaid. */
const box = fc.nat(9).map((number) => `box${String(number)}`);

const flowchart = fc
  .array(
    fc.tuple(
      box,
      fc.constantFrom("-->", "---", "-.->", "==>"),
      fc.option(label),
      box,
    ),
    { minLength: 1, maxLength: 8 },
  )
  // The drawer has no place for a line from a box to itself, and says so.
  .map((lines) => lines.filter(([from, , , to]) => from !== to))
  .filter((lines) => lines.length > 0)
  .map((lines) =>
    [
      "flowchart LR",
      ...lines.map(
        ([from, arrow, words, to]) =>
          `  ${from} ${arrow}${words === null ? "" : `|${words}|`} ${to}`,
      ),
    ].join("\n"),
  );

const tables = fc
  .array(
    fc.tuple(
      box,
      fc.constantFrom("||", "|o", "}o", "}|"),
      fc.constantFrom("--", ".."),
      fc.constantFrom("||", "o|", "o{", "|{"),
      box,
      label,
    ),
    { minLength: 1, maxLength: 8 },
  )
  .map((lines) =>
    [
      "erDiagram",
      ...lines.map(
        ([from, left, dashes, right, to, words]) =>
          `  ${from} ${left}${dashes}${right} ${to} : "${words}"`,
      ),
    ].join("\n"),
  );

async function expectAllShown(source: string) {
  const said = await saidIn(source);
  const shown = shownIn(drawDiagram(source));
  expect(shown.lines).toEqual(said.lines);
  expect(said.words.filter((words) => !shown.text.includes(words))).toEqual([]);
}

describe("diagrams", () => {
  // The drawer leaves out what it doesn't know, and says nothing.
  it.each(written)("shows all that is written in $name", async ({ source }) => {
    await expectAllShown(source);
  });

  it("shows each line of a flowchart, and of tables", async () => {
    await fc.assert(
      fc.asyncProperty(fc.oneof(flowchart, tables), expectAllShown),
    );
  });

  it("brings no styles or addresses of its own into the page", async () => {
    await fc.assert(
      fc.property(fc.oneof(flowchart, tables), (source) => {
        const html = drawDiagram(source);
        expect(html).not.toMatch(/<style|url\(['"]?http|@import/);
        expect(html).toMatch(
          / width="\d+" height="\d+" style="min-width:\d+px/,
        );
      }),
    );
  });
});
