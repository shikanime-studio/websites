import type { AstroIntegration } from "astro";
import type { Plugin } from "vite";
import type { Build } from "./worker";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
// By name, as Node reads this file itself, and wants endings on paths.
import { addressOf } from "@shikanime-studio/offline/files";
import { build } from "vite";

const source = fileURLToPath(new URL("service-worker.ts", import.meta.url));

const register = fileURLToPath(new URL("register.ts", import.meta.url));

/** What a browser needs of the files in `directory`, and which build it is. */
export async function readBuild(
  directory: string,
  hasShell: boolean,
): Promise<Build> {
  const entries = await readdir(directory, {
    recursive: true,
    withFileTypes: true,
  });
  const files = await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const file = path.join(entry.parentPath, entry.name);
        const contents = await readFile(file);
        const address = addressOf({
          path: path.relative(directory, file).split(path.sep).join("/"),
          size: contents.length,
        });
        const print = createHash("sha256").update(contents).digest("hex");
        return address === undefined ? [] : [{ address, print }];
      }),
  );
  const needed = files.flat().sort((a, b) => (a.address < b.address ? -1 : 1));
  const version = createHash("sha256")
    .update(JSON.stringify([hasShell, needed]))
    .digest("hex")
    .slice(0, 16);
  return { version, files: needed.map(({ address }) => address), hasShell };
}

/** Writes `sw.js` next to the files that it keeps. */
async function writeWorker(directory: string, hasShell: boolean) {
  const known = await readBuild(directory, hasShell);
  const result = await build({
    configFile: false,
    envFile: false,
    publicDir: false,
    logLevel: "warn",
    define: { __STUDIO_BUILD__: JSON.stringify(known) },
    build: {
      write: false,
      modulePreload: false,
      rolldownOptions: { input: source, output: { format: "iife" } },
    },
  });
  const outputs = [result]
    .flat()
    .flatMap((one) => ("output" in one ? one.output : []));
  const worker = outputs.find((output) => output.type === "chunk");
  if (!worker) throw new Error("The service worker was not built.");
  await writeFile(path.join(directory, "sw.js"), worker.code);
}

/** Opens an app on TanStack Start without a connection. */
export const offlineApp = (): Plugin => ({
  name: "studio-offline",
  apply: "build",
  applyToEnvironment: ({ name }) => name === "client",
  writeBundle: {
    order: "post",
    sequential: true,
    handler: async ({ dir }) => {
      if (dir !== undefined) await writeWorker(dir, true);
    },
  },
});

/** Opens a site made of Astro pages without a connection. */
export const offlineSite = (): AstroIntegration => ({
  name: "studio-offline",
  hooks: {
    "astro:config:setup": ({ injectScript }) => {
      injectScript(
        "page",
        `import { registerWorker } from ${JSON.stringify(register)};
        registerWorker();`,
      );
    },
    "astro:build:done": ({ dir }) => writeWorker(fileURLToPath(dir), false),
  },
});
