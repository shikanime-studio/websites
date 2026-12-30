import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Highlight from "./highlight";
import * as Markdown from "./markdown";

const code = fc.stringMatching(/^const [a-z]{1,8} = \d{1,4};$/);
const render = (source: string) =>
  Effect.runPromise(
    Markdown.render("/page.md", source, {
      hast: [Highlight.plugin(["mermaid"])],
    }),
  );
const written = />([^<]+)/g;
const textOf = (html: string) =>
  Array.from(html.matchAll(written), ([, text]) => text).join("");

describe("a piece of code", () => {
  it("has its colors, and still says the same", async () => {
    const language = fc.constantFrom("ts", "sh", "", "nobody-speaks-this");
    await fc.assert(
      fc.asyncProperty(code, language, async (line, name) => {
        const { html } = await render(`\`\`\`${name}\n${line}\n\`\`\`\n`);
        expect(html).toContain("light-dark(");
        expect(textOf(html).trim()).toBe(line);
      }),
      { numRuns: 25 },
    );
  });

  it("is left alone in a language that the page handles", async () => {
    await fc.assert(
      fc.asyncProperty(code, async (line) => {
        const { html } = await render(`\`\`\`mermaid\n${line}\n\`\`\`\n`);
        expect(html).toContain('<code class="language-mermaid">');
        expect(html).not.toContain("light-dark(");
      }),
      { numRuns: 25 },
    );
  });
});
