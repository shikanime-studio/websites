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

const nameOf = (
  files: string[],
  cases: Record<string, true>,
): TypedFlatConfigItem => ({
  files,
  rules: { "unicorn/filename-case": ["error", { cases }] },
});

/** How files are called, by the folder they are in. See `AGENTS.md`. */
const named: TypedFlatConfigItem[] = [
  nameOf(["src/{lib,rpc,i18n,workers,data,scripts}/**/*.ts"], {
    kebabCase: true,
  }),
  // A file with several small parts, or none, is not called after one.
  nameOf(["src/components/**/*.{ts,tsx,astro}", "src/layouts/**/*"], {
    kebabCase: true,
    pascalCase: true,
  }),
  nameOf(["src/hooks/**/*.{ts,tsx}"], { camelCase: true }),
  nameOf(["scripts/**/*", "tests/**/*.ts"], { kebabCase: true }),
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
    rules: {
      "unicorn/number-literal-case": "off",
      // Its fix breaks the errors of Effect: it turns `extends
      // Schema.TaggedError` into `extends new Schema.TaggedError`.
      "unicorn/throw-new-error": "off",
    },
  },
  {
    // A cast says what something is without looking. What comes in is read
    // with a schema, and the rest is for the compiler to work out. Tests may
    // still pass off a stand-in as the real thing.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["**/*.spec.ts", "**/*-fixture.ts"],
    rules: {
      "ts/consistent-type-assertions": ["error", { assertionStyle: "never" }],
    },
  },
  ...named,
  {
    // It gives a promise: what fails later is not put down to its test.
    files: ["**/*.spec.ts", "**/*.spec.tsx", "**/*-fixture.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "ExpressionStatement > CallExpression[callee.object.name='fc'][callee.property.name=/^(assert|check)$/]",
          message: "Await the property, or the test ends before it does.",
        },
      ],
    },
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
