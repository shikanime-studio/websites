import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { readBuild } from "./build";

const name = fc.stringMatching(/^[a-z]{1,6}$/);
const files = fc.dictionary(name, fc.string(), { minKeys: 1, maxKeys: 5 });

/** The build of a folder that holds exactly these files. */
async function buildOf(contents: Record<string, string>, hasShell: boolean) {
  const directory = mkdtempSync(path.join(tmpdir(), "studio-offline-"));
  try {
    mkdirSync(path.join(directory, "assets"));
    for (const [file, text] of Object.entries(contents)) {
      writeFileSync(path.join(directory, "assets", `${file}.js`), text);
    }
    return await readBuild(directory, hasShell);
  } finally {
    rmSync(directory, { recursive: true });
  }
}

it("has the same version for the same files, and only for those", async () => {
  await fc.assert(
    fc.asyncProperty(files, files, fc.boolean(), async (one, other, shell) => {
      const [first, again, second] = await Promise.all([
        buildOf(one, shell),
        buildOf(one, shell),
        buildOf(other, shell),
      ]);
      expect(again).toEqual(first);
      const isSame =
        JSON.stringify(Object.entries(one).sort()) ===
        JSON.stringify(Object.entries(other).sort());
      expect(second.version === first.version).toBe(isSame);
    }),
    { numRuns: 50 },
  );
});

it("lists every file that a page needs", async () => {
  await fc.assert(
    fc.asyncProperty(files, async (contents) => {
      const { files: listed } = await buildOf(contents, true);
      expect(listed).toEqual(
        Object.keys(contents)
          .map((file) => `/assets/${file}.js`)
          .sort(),
      );
    }),
    { numRuns: 50 },
  );
});
