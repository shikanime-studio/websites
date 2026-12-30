import type { Plugin } from "vite";
import { writeWorker } from "#build";

/** Opens an app on TanStack Start without a connection. */
export default function offline(): Plugin {
  return {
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
}
