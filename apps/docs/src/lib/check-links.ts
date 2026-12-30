import type { Plugin } from "vite";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { brokenLinks } from "./broken-links";

const index = /index\.html$/;

async function check(folder: string) {
  const files = await readdir(folder, { recursive: true });
  const pages = await Promise.all(
    files
      .filter((file) => file.endsWith(".html"))
      .map(
        async (file) =>
          [
            `/${file.replaceAll("\\", "/").replace(index, "")}`,
            await readFile(path.join(folder, file), "utf8"),
          ] as const,
      ),
  );
  const broken = brokenLinks(new Map(pages));
  if (broken.length > 0) {
    throw new Error(`Broken links:\n${broken.join("\n")}`);
  }
}

/** Stops the build when a page links to one that is not there. */
export const checkLinks = (): Plugin => ({
  name: "docs:check-links",
  enforce: "post",
  buildApp: {
    // Once the pages are written.
    order: "post",
    handler: async ({ environments: { client } }) => {
      if (!client) throw new Error("The site has no files for the browser.");
      const { root, build } = client.config;
      await check(path.resolve(root, build.outDir));
    },
  },
});
