import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Effect } from "effect";
import * as fc from "fast-check";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { introOf, renderPage } from "./markdown";

const name = fc.stringMatching(/^[A-Z][a-z]{1,9}( [a-z]{1,9}){0,3}$/);
const base = "/guide";

describe("introOf", () => {
  it("reads the title, and what stands for it in a list", async () => {
    await fc.assert(
      fc.property(
        name,
        fc.option(name, { nil: undefined }),
        fc.nat(99),
        (title, label, position) => {
          const lines = [
            `position: ${position}`,
            ...(label ? [`label: ${label}`] : []),
          ];
          const text = `---\n${lines.join("\n")}\n---\n\n# ${title}\n`;
          expect(Effect.runSync(introOf("page.md", text))).toEqual({
            position,
            title,
            label: label ?? title,
          });
        },
      ),
    );
  });

  it("refuses a page without a place or a title", async () => {
    await fc.assert(
      fc.property(name, (title) => {
        for (const text of [
          `# ${title}\n`,
          `---\nposition: 1\n---\n\n${title}\n`,
        ]) {
          expect(
            Effect.runSync(Effect.flip(introOf("page.md", text)))._tag,
          ).toBe("UnreadablePage");
        }
      }),
    );
  });
});

describe("renderPage", () => {
  let folder = "";
  beforeAll(async () => {
    folder = await mkdtemp(path.join(tmpdir(), "guide-"));
  });
  afterAll(() => rm(folder, { recursive: true }));

  it("leaves gaps for each picture, which knows its size and leads to itself", async () => {
    const size = fc.integer({ min: 1, max: 40 });
    const picture = fc.record({ words: name, width: size, height: size });
    await fc.assert(
      fc.asyncProperty(fc.array(picture, { maxLength: 4 }), async (all) => {
        const files = all.map((_, index) => path.join(folder, `${index}.webp`));
        await Promise.all(
          all.map(({ width, height }, index) =>
            sharp({
              create: { width, height, channels: 3, background: "red" },
            }).toFile(files[index]!),
          ),
        );
        const text = all
          .map(({ words }, index) => `![${words}](${index}.webp)\n`)
          .join("\n");
        const { pieces, pictures } = await Effect.runPromise(
          renderPage({ file: "page.md", text, folder, base }),
        );
        expect(pictures).toEqual(files.flatMap((file) => [file, file]));
        expect(pieces).toHaveLength(2 * all.length + 1);
        for (const [index, { words, width, height }] of all.entries()) {
          const html = pieces.slice(2 * index, 2 * index + 3).join("");
          expect(html).toContain(`alt="${words}"`);
          expect(html).toContain(`width="${width}"`);
          expect(html).toContain(`height="${height}"`);
        }
      }),
      { numRuns: 25 },
    );
  });

  it("opens another site beside the app, and its own pages in it", async () => {
    await fc.assert(
      fc.asyncProperty(name, fc.webUrl(), async (words, url) => {
        const page = (link: string) =>
          Effect.runPromise(
            renderPage({
              file: "page.md",
              text: `[${words}](${link})`,
              folder,
              base,
            }),
          );
        const { pieces: out } = await page(`<${url}>`);
        expect(out.join("")).toContain('target="_blank"');
        const { pieces: own } = await page("index.md");
        expect(own.join("")).toContain('href="/guide"');
        expect(own.join("")).not.toContain("target");
      }),
      { numRuns: 25 },
    );
  });
});
