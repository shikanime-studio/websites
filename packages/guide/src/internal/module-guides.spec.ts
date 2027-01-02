import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as ModuleGuides from "./module-guides";

const word = fc.stringMatching(/^[a-z][a-z\d]{0,9}$/);
const title = fc.stringMatching(/^[A-Z][a-z]{1,9}$/);

/** Modules in folders, each with a name for its file and one for itself. */
const modules = fc.uniqueArray(
  fc.record({ folder: word, file: word, module: word, title }),
  { minLength: 1, maxLength: 4, selector: ({ module }) => module },
);

const written = (module: string, title: string) =>
  `---\nmodule: ${module}\n---\n\n# ${title}\n\nIt does ${module}.\n`;

/** Gives a test an app whose modules are in files. */
async function inFiles(
  files: Readonly<Record<string, string>>,
  test: (app: { base: string; modules: ModuleGuides.Options }) => Promise<void>,
) {
  const root = await mkdtemp(path.join(tmpdir(), "modules-"));
  try {
    for (const [file, text] of Object.entries(files)) {
      const place = path.join(root, file);
      await mkdir(path.dirname(place), { recursive: true });
      await writeFile(place, text);
    }
    const folders = [pathToFileURL(`${root}/`)];
    await test({
      base: "/guide",
      modules: { folders, base: "/modules", part: "guide" },
    });
  } finally {
    await rm(root, { recursive: true });
  }
}

const faultOf = (app: Parameters<typeof ModuleGuides.check>[0]) =>
  Effect.runPromise(Effect.flip(ModuleGuides.check(app)));

describe("the guides beside the code of modules", () => {
  it("are found by the module that each is of, wherever it is", async () => {
    await fc.assert(
      fc.asyncProperty(modules, async (all) => {
        const files = Object.fromEntries(
          all.map(({ folder, file, module, title }, at) => [
            `${folder}/${at}${file}.guide.md`,
            written(module, title),
          ]),
        );
        const beside = { "mine/README.md": "# Not one of them\n" };
        await inFiles({ ...files, ...beside }, async (app) => {
          await Effect.runPromise(ModuleGuides.check(app));
          const pages = await Effect.runPromise(ModuleGuides.readHtml(app));
          expect(pages.map(({ address }) => address).sort()).toEqual(
            [
              "/modules",
              ...all.map(({ module }) => `/modules/${module}`),
            ].sort(),
          );
          for (const { module } of all) {
            const page = pages.find(
              ({ address }) => address === `/modules/${module}`,
            );
            expect(page?.html).toContain(`It does ${module}.`);
            // The page that shows it has the name over it.
            expect(page?.html).not.toContain("<h1");
          }
        });
      }),
      { numRuns: 20 },
    );
  });

  it("are refused when two are of one module, and not for translations", async () => {
    await fc.assert(
      fc.asyncProperty(word, title, async (module, title) => {
        const text = written(module, title);
        const files = { "a.guide.md": text, "a.guide.fr.md": text };
        await inFiles(files, async (app) => {
          await Effect.runPromise(ModuleGuides.check(app));
        });
        await inFiles({ ...files, "b.guide.md": text }, async (app) => {
          expect(await faultOf(app)).toMatchObject({ _tag: "SameModule" });
        });
      }),
      { numRuns: 20 },
    );
  });

  it("are refused when only a translation is there, or no module is named", async () => {
    await inFiles({ "a.guide.fr.md": written("a", "A") }, async (app) => {
      expect(await faultOf(app)).toMatchObject({ _tag: "MissingFirst" });
    });
    await inFiles({ "a.guide.md": "# A\n" }, async (app) => {
      expect(await faultOf(app)).toMatchObject({ _tag: "UnreadablePage" });
    });
  });
});
