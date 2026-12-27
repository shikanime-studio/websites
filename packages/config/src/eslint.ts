import type { OptionsConfig, TypedFlatConfigItem } from "@antfu/eslint-config";
import antfu from "@antfu/eslint-config";
import pluginRouter from "@tanstack/eslint-plugin-router";

type Lint = ReturnType<typeof antfu>;

/** What no workspace wants linted: installed, built and reported files. */
const ignored = [
  "node_modules/**",
  "dist/**",
  ".astro/**",
  ".output/**",
  ".tanstack/**",
  ".wrangler/**",
  "playwright-report/**",
  "test-results/**",
];

const common: TypedFlatConfigItem[] = [
  { ignores: ignored },
  {
    files: ["**/*.css", "**/*.json", "**/*.jsonc"],
    rules: {
      "format/prettier": "off",
      "jsonc/sort-keys": "off",
    },
  },
  {
    // Markdown is formatted by rumdl in treefmt; Prettier disagrees with it
    // about blank lines inside lists.
    files: ["**/*.md"],
    rules: { "format/prettier": "off" },
  },
  {
    // Hex casing is style, not correctness, and the rule's configured value
    // differs between the local and CI configs. Pick "off" so both agree.
    files: ["**/*.ts", "**/*.tsx"],
    rules: { "unicorn/number-literal-case": "off" },
  },
];

/** The options of a workspace whose components are written in React. */
export const reactLint: OptionsConfig = {
  jsx: { a11y: true },
  react: { reactCompiler: true },
};

/** The rules every workspace starts from, then its own `more`. */
export function studioLint(
  options: OptionsConfig = {},
  ...more: TypedFlatConfigItem[]
): Lint {
  return antfu(
    { formatters: true, stylistic: false, ...options },
    ...common,
    ...more,
  );
}

/** The rules of an app on TanStack Start. */
export function appLint(...more: TypedFlatConfigItem[]): Lint {
  return studioLint(
    reactLint,
    {
      files: ["**/routeTree.gen.ts"],
      rules: { "eslint-comments/no-unlimited-disable": "off" },
    },
    {
      files: ["**/routes/**/*.{ts,tsx}"],
      rules: { "react-refresh/only-export-components": "off" },
    },
    ...more,
    ...pluginRouter.configs["flat/recommended"],
  );
}
