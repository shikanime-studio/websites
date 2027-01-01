import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Markdown from "./markdown";

const words = fc.stringMatching(/^[A-Z][a-z]{1,9}( [a-z]{1,9}){0,3}$/);
const file = "/pages/page.md";
const render = (source: string, options?: Markdown.Options) =>
  Effect.runPromise(Markdown.render(file, source, options));

describe("what a file says of itself", () => {
  it("is read, also over several lines, and is not in the page", async () => {
    await fc.assert(
      fc.asyncProperty(words, words, words, async (title, summary, more) => {
        const source = `---\ntitle: ${title}\nsummary:\n  ${summary}\n  ${more}\n---\n\n# ${title}\n`;
        expect(await Effect.runPromise(Markdown.frontOf(file, source))).toEqual(
          { title, summary: `${summary} ${more}` },
        );
        expect(Markdown.titleOf(source)).toBe(title);
        expect((await render(source)).html).not.toContain("summary:");
      }),
    );
  });

  it("names the file that can't be read", async () => {
    const fault = await Effect.runPromise(
      Effect.flip(Markdown.frontOf(file, "---\na: [\n---\n")),
    );
    expect(fault).toMatchObject({ _tag: "Unreadable", file });
  });
});

describe("a page", () => {
  it("lists its headings in order, each with an id of its own", async () => {
    const heading = fc.record({ depth: fc.integer({ min: 1, max: 6 }), words });
    await fc.assert(
      fc.asyncProperty(fc.array(heading), async (all) => {
        const source = all
          .map(({ depth, words: text }) => `${"#".repeat(depth)} ${text}`)
          .join("\n\n");
        const { headings, html } = await render(source);
        expect(headings.map(({ depth, text }) => [depth, text])).toEqual(
          all.map(({ depth, words: text }) => [depth, text]),
        );
        expect(new Set(headings.map(({ id }) => id)).size).toBe(all.length);
        for (const { depth, id, text } of headings) {
          expect(html).toContain(`<h${depth} id="${id}">${text}</h${depth}>`);
        }
      }),
    );
  });

  it("has each table in a box that a keyboard can scroll, named by the heading above", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(words, { minLength: 1 }), async (titles) => {
        const { html } = await render(
          titles
            .map((title) => `## ${title}\n\n| ${title} |\n| --- |\n| one |\n`)
            .join("\n"),
        );
        const boxes = html.matchAll(
          /<div class="prose__table" role="group" aria-label="([^"]*)" tabindex="0">\s*<table>/g,
        );
        expect(Array.from(boxes, ([, name]) => name)).toEqual(titles);
      }),
    );
  });

  it("has the ids of the text that it is a translation of", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(words, words), { minLength: 1, maxLength: 6 }),
        async (titles) => {
          const text = (at: 0 | 1) =>
            titles.map((title) => `## ${title[at]}\n`).join("\n");
          const ids = (await render(text(0))).headings.map(({ id }) => id);
          const { headings } = await render(text(1), { ids });
          expect(headings.map(({ id }) => id)).toEqual(ids);
          expect(headings.map((heading) => heading.text)).toEqual(
            titles.map(([, title]) => title),
          );
        },
      ),
    );
  });

  it("is summed up by its first paragraph, without its marks", async () => {
    await fc.assert(
      fc.asyncProperty(words, words, words, async (title, first, second) => {
        const { summary } = await render(
          `# ${title}\n\n**${first}**\nand [${second}](x.md)\n\n${second}\n`,
        );
        expect(summary).toBe(`${first} and ${second}`);
      }),
    );
    expect((await render("# Alone\n")).summary).toBeUndefined();
  });
});
