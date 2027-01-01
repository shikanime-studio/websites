import type { Plugin, PluginOption } from "vite";
import { fileURLToPath } from "node:url";
import typegpu from "unplugin-typegpu/vite";
import { build } from "vite";

/** A script for the seal, and the name that the page imports its text by. */
export interface SealedScriptOptions {
  readonly name: string;
  /** The file to start with. */
  readonly entry: URL;
  /** What its code needs to become JavaScript. */
  readonly plugins?: PluginOption[];
}

/**
 * Bundles what runs in the seal to one script without imports, and gives it as
 * text. A sealed frame reaches no address, so it can't load a script itself.
 */
async function bundle({
  entry,
  plugins = [],
}: SealedScriptOptions): Promise<string> {
  const built = await build({
    configFile: false,
    logLevel: "error",
    // Before they were bundled, these asked for a process.
    define: {
      "process.env.NODE_ENV": '"production"',
      "process.env.BABEL_TYPES_8_BREAKING": "undefined",
    },
    plugins,
    build: {
      write: false,
      minify: true,
      lib: { entry: fileURLToPath(entry), formats: ["iife"], name: "sealed" },
    },
  });
  const outputs = Array.isArray(built) ? built : [built];
  for (const output of outputs) {
    if (!("output" in output)) continue;
    const [chunk] = output.output;
    return chunk.code;
  }
  throw new Error(`There is no script in ${entry.href}`);
}

/** Gives the page a script for the seal as text, once it asks for that. */
export function sealedScript(options: SealedScriptOptions): Plugin {
  const id = `virtual:${options.name}`;
  const resolved = `\0${id}`;
  let script: Promise<string> | undefined;
  return {
    name: options.name,
    resolveId: (asked) => (asked === id ? resolved : undefined),
    async load(asked) {
      if (asked !== resolved) return;
      // Nothing is compiled on a server, which would only carry it around.
      if (this.environment.config.consumer === "server") {
        return "export default '';";
      }
      script ??= bundle(options);
      return `export default ${JSON.stringify(await script)};`;
    },
  };
}

/** For apps that let people add effects. The page loads it when it needs it. */
export const sealedEffects = (): Plugin =>
  sealedScript({
    name: "sealed-effects",
    entry: new URL("sealed/worker.ts", import.meta.url),
    plugins: [typegpu()],
  });
