import type { AstroIntegration } from "astro";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { brokenLinks } from "./broken-links";

const index = /index\.html$/;

/** Stops the build when a page links to one that is not there. */
export const checkLinks = (): AstroIntegration => ({
  name: "check-links",
  hooks: {
    "astro:build:done": async ({ dir }) => {
      const root = fileURLToPath(dir);
      const files = await readdir(root, { recursive: true });
      const pages = await Promise.all(
        files
          .filter((file) => file.endsWith(".html"))
          .map(
            async (file) =>
              [
                `/${file.replaceAll("\\", "/").replace(index, "")}`,
                await readFile(join(root, file), "utf8"),
              ] as const,
          ),
      );
      const broken = brokenLinks(new Map(pages));
      if (broken.length > 0) {
        throw new Error(`Broken links:\n${broken.join("\n")}`);
      }
    },
  },
});
