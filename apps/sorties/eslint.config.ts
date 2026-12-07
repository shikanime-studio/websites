import { defineConfig } from "@shikanime-studio/eslint-config";

export default defineConfig({
  router: true,
  ignores: [
    // Both are generated: TanStack Router writes its own eslint-disable and
    // @ts-nocheck header, and wrangler writes the worker types. Linting them
    // reviews the generator, not this app.
    "src/routeTree.gen.ts",
    "src/worker-configuration.d.ts",
  ],
});
