import antfu, { type TypedFlatConfigItem } from "@antfu/eslint-config";
import pluginRouter from "@tanstack/eslint-plugin-router";

/**
 * The repo's lint contract, in one place.
 *
 * Every app used to carry its own copy of this, so the same rule was switched
 * off slightly differently in eight files and nobody noticed when one drifted.
 * An app config now states only what makes that app different:
 *
 *   export default defineConfig({ router: true });
 *
 * Something an app must genuinely override (a rule that is wrong for its
 * framework, an extra generated directory) goes in its own `overrides`.
 */
export interface StudioLintOptions {
  /** TanStack Router app: adds the route plugin and its consequences. */
  readonly router?: boolean;
  /** Astro app. */
  readonly astro?: boolean;
  /**
   * Prettier-backed formatting. On by default; the docs site turns it off
   * because its Markdown tables are hand-aligned for reading in source.
   */
  readonly formatters?: boolean;
  /** Extra generated directories this app must skip. */
  readonly ignores?: readonly string[];
  /** App-specific config appended after the shared blocks. */
  readonly overrides?: readonly TypedFlatConfigItem[];
}

export function defineConfig(options: StudioLintOptions = {}) {
  const {
    router = false,
    astro = false,
    formatters = true,
    ignores = [],
    overrides = [],
  } = options;

  return antfu(
    {
      ...(astro ? { astro: true } : {}),
      formatters,
      stylistic: false,
      ...(router ? { jsx: { a11y: true }, react: { reactCompiler: true } } : {}),
    },
    {
      // Build output and generated types are never this repo's code.
      ignores: [
        "dist/**",
        ".output/**",
        ".wrangler/**",
        ".tanstack/**",
        ".astro/**",
        ".docusaurus/**",
        "build/**",
        "public/sw.js",
        // Generators write their own disable headers and type escapes
        // (`eslint-disable`, `@ts-nocheck`). Linting those files reviews the
        // generator, not this repo, and the header is never this repo's choice.
        "**/routeTree.gen.ts",
        "**/worker-configuration.d.ts",
        ...ignores,
      ],
    },
    {
      // CSS is formatted, not restyled. The rule stays on so real drift still
      // fails; it is only configured to this repo's double-quote convention.
      files: ["**/*.css"],
      rules: {
        "format/prettier": ["error", { parser: "css", singleQuote: false }],
      },
    },
    {
      // package.json key order in this repo is deliberate and not alphabetical:
      // engines sits last, after the dependency blocks. Declaring it keeps
      // --fix from reshuffling one app away from its siblings, and still fails
      // on genuine disorder.
      //
      // tsconfig.json is deliberately NOT policed here. Its key order differs
      // between the Vite apps and the Astro apps (only the latter have
      // `exclude`), so a single order list cannot describe both, and there is
      // no repo-wide convention to protect.
      files: ["package.json"],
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
            ],
          },
        ],
      },
    },
    ...(router ? { jsx: { a11y: true }, react: { reactCompiler: true } } : {}),
    },
    {
      // Build output and generated types are never this repo's code.
      ignores: [
        "dist/**",
        ".output/**",
        ".wrangler/**",
        ".tanstack/**",
        ".astro/**",
        ".docusaurus/**",
        "build/**",
        "public/sw.js",
        // Generators write their own disable headers and type escapes
        // (`eslint-disable`, `@ts-nocheck`). Linting those files reviews the
        // generator, not this repo, and the header is never this repo's choice.
        "**/routeTree.gen.ts",
        "**/worker-configuration.d.ts",
        ...ignores,
      ],
    },
    {
      // CSS is formatted, not restyled. The rule stays on so real drift still
      // fails; it is only configured to this repo's double-quote convention.
      files: ["**/*.css"],
      rules: {
        "format/prettier": ["error", { parser: "css", singleQuote: false }],
      },
    },
    {
      // Package manifest order here is deliberate and not alphabetical:
      // engines sits last. Declaring it keeps --fix from reshuffling an app
      // away from its siblings, and still fails on genuine disorder.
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
              "references",
            ],
          },
        ],
      },
    },
    ...(router
      ? [
          {
            // Every TanStack Router file must export its `Route` beside the
            // component it renders, so the module cannot be component-only.
            // Scoped to route files so the rule still guards real components.
            files: ["**/routes/**/*.{ts,tsx}"],
            rules: { "react-refresh/only-export-components": "off" as const },
          },
          ...pluginRouter.configs["flat/recommended"],
        ]
      : []),
    ...overrides,
  );
}
