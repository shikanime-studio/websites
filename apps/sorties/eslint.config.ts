import antfu from "@antfu/eslint-config";
import pluginRouter from "@tanstack/eslint-plugin-router";

export default antfu(
  {
    formatters: true,
    stylistic: false,
    jsx: {
      a11y: true,
    },
    react: {
      reactCompiler: true,
    },
  },
  {
    ignores: [
      "dist/**",
      ".wrangler/**",
      ".tanstack/**",
      ".output/**",
      "public/sw.js",
      // Generated: TanStack Router writes its own eslint-disable and @ts-nocheck
      // header, and wrangler writes the worker types. Linting them reviews the
      // generator, not this app.
      "src/routeTree.gen.ts",
      "src/worker-configuration.d.ts",
    ],
  },
  {
    // Every app here orders package.json the same way, and it is neither
    // alphabetical nor upstream's VS Code manifest order: engines belongs last.
    // Declaring the repo's order keeps --fix from reshuffling this file away
    // from its seven siblings, and still fails on genuine disorder.
    files: ["package.json", "tsconfig.json"],
    rules: {
      "jsonc/sort-keys": [
        "error",
        {
          pathPattern: "^$",
          order: [
            "name",
            "version",
            "private",
            "type",
            "packageManager",
            "description",
            "license",
            "scripts",
            "dependencies",
            "devDependencies",
            "engines",
            "compilerOptions",
            "extends",
            "include",
            "exclude",
          ],
        },
      ],
    },
  },
  {
    // CSS keeps double quotes because every other app and the design package
    // write `@import "..."` that way. Configuring the rule to that convention
    // is a fix; switching it off would let real formatting drift through, which
    // is exactly what the deleted override used to hide.
    files: ["**/*.css"],
    rules: {
      "format/prettier": [
        "error",
        { parser: "css", singleQuote: false },
      ],
    },
  },
  {
    // Every TanStack Router file must export its `Route` alongside the
    // component it renders, so the module cannot be component-only. That is the
    // framework's contract, not a fast-refresh mistake. Scoped to route files
    // so the rule still guards components elsewhere.
    files: ["src/routes/**/*.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
  ...pluginRouter.configs["flat/recommended"],
);
