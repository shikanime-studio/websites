import { createRequire, findPackageJSON } from "node:module";
import { expect, it } from "vitest";

/** The runtime of Cloudflare on a computer, as a tool brings it along. */
const runtimeOf = (tool: string): string =>
  createRequire(findPackageJSON(tool, import.meta.url) ?? tool).resolve(
    "miniflare",
  );

// With an older one, what a Worker asks of Cloudflare can be missing in `dev`
// although the types and the live site have it.
it("runs `vite dev` on the same runtime as Wrangler, which writes the types", () => {
  expect(runtimeOf("@cloudflare/vite-plugin")).toBe(runtimeOf("wrangler"));
});
