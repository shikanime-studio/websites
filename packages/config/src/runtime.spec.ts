import { realpathSync } from "node:fs";
import { createRequire, findPackageJSON } from "node:module";
import { expect, it } from "vitest";

/**
 * The runtime of Cloudflare on a computer, as a tool brings it along. It stands
 * beside where pnpm really keeps the tool, and not beside the link to it.
 */
const runtimeOf = (tool: string): string => {
  const manifest = realpathSync(findPackageJSON(tool, import.meta.url) ?? tool);
  return createRequire(manifest).resolve("miniflare");
};

// With an older one, what a Worker asks of Cloudflare can be missing in `dev`
// although the types and the live site have it.
it("runs `vite dev` on the same runtime as Wrangler, which writes the types", () => {
  expect(runtimeOf("@cloudflare/vite-plugin")).toBe(runtimeOf("wrangler"));
});
