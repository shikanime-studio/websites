import { fileURLToPath } from "node:url";
import { Schema } from "effect";
import { build } from "vite";

const Built = Schema.Struct({
  output: Schema.NonEmptyArray(Schema.Struct({ code: Schema.String })),
});
const readBuilt = Schema.decodeUnknownSync(Schema.NonEmptyArray(Built));

const built = new Map<string, Promise<string>>();

const buildScript = async (entry: string) => {
  const result: unknown = await build({
    ...{ configFile: false, logLevel: "error", mode: "development" },
    define: {
      "import.meta.env.DEV": "true",
      "process.env.NODE_ENV": '"development"',
    },
    build: { lib: { entry, formats: ["es"] }, minify: false, write: false },
  });
  return readBuilt(result)[0].output[0].code;
};

/**
 * A module as one script for a browser, built once. With it a test stands in
 * for a page of another app that speaks the real contract.
 */
export function pageScript(module: URL): Promise<string> {
  const entry = fileURLToPath(module);
  const script = built.get(entry) ?? buildScript(entry);
  built.set(entry, script);
  return script;
}

/** The answer of a route, for a page with nothing but that script. */
export const scriptPage = (title: string, script = "") => ({
  ...{ status: 200, contentType: "text/html" },
  body: `<!doctype html><title>${title}</title><h1>${title}</h1><script type="module">${script}</script>`,
});
