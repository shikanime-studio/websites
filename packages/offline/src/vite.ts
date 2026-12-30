import type { Plugin } from "vite";
import path from "node:path";
import { writeWorker } from "#build";

export interface OfflineOptions {
  /** Whether the pages are written when the app is built, as TanStack says it. */
  readonly prerender?: boolean;
}

const afterFiles: Plugin = {
  name: "studio:offline",
  apply: "build",
  applyToEnvironment: ({ name }) => name === "client",
  writeBundle: {
    order: "post",
    sequential: true,
    handler: async ({ dir }) => {
      if (dir !== undefined) await writeWorker(dir, true);
    },
  },
};

/** Written pages are kept as they are, so the worker comes after them. */
const afterPages: Plugin = {
  name: "studio:offline",
  enforce: "post",
  buildApp: {
    order: "post",
    handler: async ({ environments }) => {
      const { client } = environments;
      if (!client) throw new Error("The app has no files for the browser.");
      const { root, build } = client.config;
      await writeWorker(path.resolve(root, build.outDir), false);
    },
  },
};

/** Opens an app on TanStack Start without a connection. */
export default function offline({
  prerender = false,
}: OfflineOptions = {}): Plugin {
  return prerender ? afterPages : afterFiles;
}
