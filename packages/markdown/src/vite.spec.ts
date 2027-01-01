import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Effect } from "effect";
import * as fc from "fast-check";
import { createServer } from "vite";
import { afterAll, beforeAll, expect, it } from "vitest";
import * as Markdown from "./markdown";
import { markdown } from "./vite";

let folder = "";
beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "markdown-"));
});
afterAll(() => rm(folder, { recursive: true }));

it("gives the page, its introduction, headings and passages to who imports them", async () => {
  const server = await createServer({
    root: folder,
    configFile: false,
    logLevel: "silent",
    server: { middlewareMode: true, ws: false, watch: null },
    plugins: [
      markdown({
        read: (file, source) =>
          Effect.map(Markdown.render(file, source), ({ html }) => ({ html })),
      }),
    ],
  });
  const words = fc.stringMatching(/^[A-Z][a-z]{1,9}$/);
  let count = 0;
  try {
    await fc.assert(
      fc.asyncProperty(words, fc.nat(99), async (title, position) => {
        const name = `page-${count++}.md`;
        await writeFile(
          path.join(folder, name),
          `---\nposition: ${position}\n---\n\n# ${title}\n\n## ${title} it\n`,
        );
        const page = await server.ssrLoadModule(`/${name}`);
        expect(page.default.html).toContain(title);
        const intro = await server.ssrLoadModule(`/${name}?intro`);
        expect(intro.default).toEqual({ front: { position }, title });
        const headings = await server.ssrLoadModule(`/${name}?headings`);
        expect(headings.default).toEqual([
          { depth: 1, id: title.toLowerCase(), text: title },
          { depth: 2, id: `${title.toLowerCase()}-it`, text: `${title} it` },
        ]);
        const passages = await server.ssrLoadModule(`/${name}?passages`);
        expect(passages.default).toEqual([
          { id: title.toLowerCase(), title, text: "" },
          { id: `${title.toLowerCase()}-it`, title: `${title} it`, text: "" },
        ]);
      }),
      { numRuns: 20 },
    );
  } finally {
    await server.close();
  }
});
