import { mkdtemp, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import * as fc from "fast-check";
import sharp from "sharp";
import { build } from "vite";
import { describe, expect, it } from "vitest";
import { sizedPictures } from "./sized-pictures";

const side = fc.integer({ min: 8, max: 64 });

/** Builds a page that imports a picture, and measures the files it gets. */
async function filesOf(size: { width: number; height: number }, query: string) {
  const root = await mkdtemp(path.join(tmpdir(), "pictures-"));
  await sharp({ create: { ...size, channels: 3, background: "#c33" } })
    .webp()
    .toFile(path.join(root, "red.webp"));
  await writeFile(
    path.join(root, "main.js"),
    `import red from "./red.webp?${query}"; console.log(red);`,
  );
  await build({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [sizedPictures()],
    build: { rolldownOptions: { input: path.join(root, "main.js") } },
  });
  const assets = path.join(root, "dist/assets");
  const names = await readdir(assets);
  const pictures = names.filter((name) => !name.endsWith(".js"));
  return Promise.all(
    pictures.map(async (name) => {
      const { width } = await sharp(path.join(assets, name)).metadata();
      return `${path.extname(name)} ${String(width)}`;
    }),
  );
}

describe("a picture that an import asks for", () => {
  it("comes in every size and format, and never larger than it is", async () => {
    await fc.assert(
      fc.asyncProperty(side, side, side, side, async (width, height, a, b) => {
        const files = await filesOf(
          { width, height },
          `w=${a};${b}&format=avif;webp&as=picture`,
        );
        const widths = [a, b].map((asked) => Math.min(asked, width));
        const wanted = [".avif", ".webp"].flatMap((format) =>
          widths.map((one) => `${format} ${one}`),
        );
        expect(new Set(files)).toEqual(new Set(wanted));
      }),
      { numRuns: 10 },
    );
  });
});
