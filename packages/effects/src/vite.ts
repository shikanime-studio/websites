import type { Plugin } from "vite";
import { fileURLToPath } from "node:url";
import typegpu from "unplugin-typegpu/vite";
import { build } from "vite";

const Name = "virtual:sealed-effects";
const Resolved = `\0${Name}`;
const Entry = fileURLToPath(new URL("sealed/worker.ts", import.meta.url));

/**
 * Bundles what runs in the seal to one script without imports, and gives it as
 * text. A sealed frame reaches no address, so it can't load a script itself.
 */
async function bundle(): Promise<string> {
  const built = await build({
    configFile: false,
    logLevel: "error",
    // Before they were bundled, these asked for a process.
    define: {
      "process.env.NODE_ENV": '"production"',
      "process.env.BABEL_TYPES_8_BREAKING": "undefined",
    },
    plugins: [typegpu()],
    build: {
      write: false,
      minify: true,
      lib: { entry: Entry, formats: ["iife"], name: "sealed" },
    },
  });
  const outputs = Array.isArray(built) ? built : [built];
  for (const output of outputs) {
    if (!("output" in output)) continue;
    const [chunk] = output.output;
    return chunk.code;
  }
  throw new Error("There is no script for sealed effects");
}

/** For apps that let people add effects. The page loads it when it needs it. */
export function sealedEffects(): Plugin {
  let script: Promise<string> | undefined;
  return {
    name: "sealed-effects",
    resolveId: (id) => (id === Name ? Resolved : undefined),
    async load(id) {
      if (id !== Resolved) return;
      // Nothing is compiled on a server, which would only carry it around.
      if (this.environment.config.consumer === "server") {
        return "export default '';";
      }
      script ??= bundle();
      return `export default ${JSON.stringify(await script)};`;
    },
  };
}
