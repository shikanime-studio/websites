import type {OptionsConfig, TypedFlatConfigItem} from "@antfu/eslint-config";
import antfu from "@antfu/eslint-config";
import pluginRouter from "@tanstack/eslint-plugin-router";

/**
 * The repo's lint contract, in one place.
 *
 * Every app used to carry its own copy of this, so the same rule was switched
 * off slightly differently in eight files and nobody noticed when one drifted.
 * An app config states only what makes that app different:
 *
 *   import { defineConfig } from "@shikanime-studio/eslint-config";
 *   export default defineConfig({ router: true });
 *
 * Something an app must genuinely override (a rule that is wrong for its
 * framework, an extra generated directory) goes in its own `overrides`.
 */
export interface StudioLintOptions {
  /** React app: enables the JSX and React rules. */
  readonly react?: boolean;
  /** TanStack Router app: adds the route plugin and its consequences. */
  readonly router?: boolean;
  /** Astro app. */
  readonly astro?: boolean;
  /**
   * Prettier-backed formatting. On by default; the docs site turns it off
   * because its Markdown tables are hand-aligned for reading in source.
   */
  readonly formatters?: boolean;
  /**
   * Which package.json layout this project uses. Apps put `scripts` before
   * their dependencies; library packages put it last and add `exports`.
   */
  readonly manifest?: "app" | "library";
  /** Extra generated directories this app must skip. */
  readonly ignores?: readonly string[];
  /** App-specific config appended after the shared blocks. */
  readonly overrides?: readonly TypedFlatConfigItem[];
}

export function defineConfig(options: StudioLintOptions = {}) {
  const {
    react = false,
    router = false,
    astro = false,
    formatters = true,
    manifest = "app",
  } = options;
  // A router app is always a React app, so callers should not have to say both.
  const usesReact = react || router;
  const extraIgnores = options.ignores ?? [];
  const extraConfigs = options.overrides ?? [];

  // No object spreads: this file is formatted by the repo's formatter, whose
  // parser rejects a conditional spread inside an object literal.
  const framework: OptionsConfig = {
    formatters,
    stylistic: false,
    jsx: { a11y: usesReact },
    react: { reactCompiler: usesReact },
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

  // Apps put `scripts` before their dependencies; library packages put it last
  // and add `exports`. That is a real difference between the two halves of the
  // repo, not drift, so it is declared by the project instead of inferred: ESLint
  // runs per project, so a manifest is always just `package.json` from where it
  // stands and no directory glob can tell the two apart.
  const manifestOrder = manifest === "library"
    ? [
        "name",
        "version",
        "private",
        "type",
        "exports",
        "dependencies",
        "peerDependencies",
        "devDependencies",
        "scripts",
      ]
    : [
        "name",
        "version",
        "private",
        "type",
        "scripts",
        "dependencies",
        "devDependencies",
        "engines",
      ];

  // Dependencies belong in the catalog, not pinned per manifest. pnpm's
  // `catalogMode` only governs `pnpm add`, so the guarantee that a manifest
  // references the catalog has to come from lint. eslint-plugin-pnpm ships the
  // rule and antfu's preset wires the plugin; enabling it here makes it a
  // contract of this repo rather than an incidental default.
  const catalogEnforcement: TypedFlatConfigItem = {
    files: ["**/package.json"],
    rules: { "pnpm/json-enforce-catalog": "error" },
  };

  const manifestKeyOrder: TypedFlatConfigItem = {
    files: ["**/package.json"],
    rules: {
      "jsonc/sort-keys": ["error", { pathPattern: "^$", order: manifestOrder }],
    },
  };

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
    catalogEnforcement,
    manifestKeyOrder,
    tsconfigSortingOff,
    ...routeFiles,
    ...routerPlugin,
    ...extraConfigs,
  );
}
