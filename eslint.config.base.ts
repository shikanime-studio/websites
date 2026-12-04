import antfu, { type OptionsConfig, type TypedFlatConfigItem } from "@antfu/eslint-config";
import pluginRouter from "@tanstack/eslint-plugin-router";

/**
 * The repo's lint contract, in one place.
 *
 * Every app used to carry its own copy of this, so the same rule was switched
 * off slightly differently in eight files and nobody noticed when one drifted.
 * An app config states only what makes that app different:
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
  const { router = false, astro = false, formatters = true } = options;
  const extraIgnores = options.ignores ?? [];
  const extraConfigs = options.overrides ?? [];

  // No object spreads: this file is formatted by the repo's formatter, whose
  // parser rejects a conditional spread inside an object literal.
  const framework: OptionsConfig = {
    formatters,
    stylistic: false,
    jsx: { a11y: router },
    react: { reactCompiler: router },
    astro,
  };

  const generated: TypedFlatConfigItem = {
    // Build output and generated types are never this repo's code, and a
    // generator's own `eslint-disable` header is not this repo's choice.
    ignores: [
      "dist/**",
      ".output/**",
      ".wrangler/**",
      ".tanstack/**",
      ".astro/**",
      ".docusaurus/**",
      "build/**",
      "public/sw.js",
      "**/routeTree.gen.ts",
      "**/worker-configuration.d.ts",
      ...extraIgnores,
    ],
  };

  const cssConvention: TypedFlatConfigItem = {
    // CSS is formatted, not restyled. The rule stays on so real drift still
    // fails; it is only configured to this repo's double-quote convention.
    files: ["**/*.css"],
    rules: {
      "format/prettier": ["error", { parser: "css", singleQuote: false }],
    },
  };

  // package.json key order here is deliberate and not alphabetical: engines
  // sits last. Declaring it keeps --fix from reshuffling one app away from its
  // siblings, and still fails on genuine disorder.
  const manifestOrder: TypedFlatConfigItem = {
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
  };

  // Every TanStack Router file must export its `Route` beside the component it
  // renders, so the module cannot be component-only. Scoped to route files so
  // the rule still guards real components elsewhere.
  // The upstream preset also sorts tsconfig.json, and two formatters in this
  // repo disagree about its key order: the preset wants `extends` first, the
  // repo's own formatter wants `compilerOptions` first. Rather than pick a
  // winner and have one tool rewrite what the other just checked, ESLint leaves
  // tsconfig ordering to the repo formatter. Genuine JSON syntax errors are
  // still caught by every other jsonc rule.
  const tsconfigSortingOff: TypedFlatConfigItem = {
    files: ["**/tsconfig.json"],
    rules: { "jsonc/sort-keys": "off" as const },
  };

  const routeFiles: TypedFlatConfigItem[] = router
    ? [
        {
          files: ["**/routes/**/*.{ts,tsx}"],
          rules: { "react-refresh/only-export-components": "off" as const },
        },
      ]
    : [];

  const routerPlugin = router ? pluginRouter.configs["flat/recommended"] : [];

  return antfu(
    framework,
    generated,
    cssConvention,
    manifestOrder,
    tsconfigSortingOff,
    ...routeFiles,
    ...routerPlugin,
    ...extraConfigs,
  );
}
