import type { OptionsConfig, TypedFlatConfigItem } from "@antfu/eslint-config";
import antfu from "@antfu/eslint-config";
import pluginRouter from "@tanstack/eslint-plugin-router";
import { directSetting } from "./direct-setting";
import { iconTooltip } from "./icon-tooltip";
import { leavingMarker } from "./leaving-marker";
import { namedFailure } from "./named-failure";

type Lint = ReturnType<typeof antfu>;

/** What no workspace wants linted: installed, built and reported files. */
const ignored = [
  "node_modules/**",
  "dist/**",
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
  nameOf(["src/{lib,rpc,i18n,workers,data,scripts}/**/*.{ts,tsx}"], {
    kebabCase: true,
  }),
  // Each is called after the component it holds. What is not one is elsewhere.
  nameOf(["src/components/**/*.{ts,tsx}"], {
    pascalCase: true,
  }),
  nameOf(["src/hooks/**/*.{ts,tsx}"], { camelCase: true }),
  nameOf(["scripts/**/*", "tests/**/*.ts"], { kebabCase: true }),
];

const only = "ExportNamedDeclaration[declaration.type='FunctionDeclaration']";

/** More ways through a component than this, and it does several jobs. */
const MostBranches = 12;
/** In lines with something in them. */
const LongestComponent = 150;

/** One small component to a file, in the folder of its subject. */
const components: TypedFlatConfigItem[] = [
  {
    files: ["src/components/**/*.tsx"],
    ignores: ["**/*.spec.tsx"],
    rules: {
      complexity: ["error", { max: MostBranches }],
      "max-lines": ["error", { max: LongestComponent, skipBlankLines: true }],
      "no-restricted-syntax": [
        "error",
        {
          selector: `${only} ~ ${only}`,
          message:
            "Keep the helpers of a component to its file, and give another component a file of its own.",
        },
      ],
    },
  },
  {
    files: ["src/components/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Program",
          message: "Put it in the folder of its subject, as AGENTS.md says.",
        },
      ],
    },
  },
];

/**
 * An icon alone says too little: every key without words says what it does. And
 * what leaves the app is marked.
 */
const says: TypedFlatConfigItem = {
  files: ["src/**/*.tsx"],
  plugins: {
    studio: {
      rules: { "icon-tooltip": iconTooltip, "leaving-marker": leavingMarker },
    },
  },
  rules: { "studio/icon-tooltip": "error", "studio/leaving-marker": "error" },
};

/**
 * What fails is never dropped unseen. A workspace takes this once it follows:
 * see "What goes wrong" in `AGENTS.md`.
 */
export const failureLint: TypedFlatConfigItem = {
  files: ["src/**/*.{ts,tsx}"],
  ignores: ["**/*.spec.ts", "**/*.spec.tsx", "**/*-fixture.ts"],
  plugins: { failures: { rules: { "named-failure": namedFailure } } },
  rules: { "failures/named-failure": "error" },
};

/** What an app is told where it runs goes through the Config of Effect. */
const settings: TypedFlatConfigItem = {
  files: ["src/**/*.{ts,tsx}"],
  ignores: ["**/*.spec.ts", "**/*-fixture.ts"],
  plugins: { settings: { rules: { "direct-setting": directSetting } } },
  rules: { "settings/direct-setting": "error" },
};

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
  ...components,
  says,
  settings,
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

const restricted = (
  because: Record<string, string>,
): NonNullable<TypedFlatConfigItem["rules"]> => ({
  "no-restricted-syntax": [
    "error",
    ...Object.entries(because).map(([selector, message]) => ({
      selector,
      message,
    })),
  ],
});

/** A package is written, and is used, like a package of Effect. */
const effectStyle: TypedFlatConfigItem[] = [
  nameOf(["src/**/*.{ts,tsx}"], { kebabCase: true }),
  {
    // A schema and its type share a name. The compiler refuses the rest.
    files: ["src/**/*.ts"],
    rules: { "ts/no-redeclare": "off" },
  },
  {
    files: ["src/**/*.ts"],
    ignores: ["**/*.spec.ts", "**/*-fixture.ts"],
    rules: restricted({
      ":function[async=true]":
        "Write it with Effect.fn, and take promises in with Effect.tryPromise.",
      "NewExpression[callee.name='Promise']": "Use Effect.callback.",
      ThrowStatement: "Fail with a Schema.TaggedError, which the type shows.",
      TryStatement: "Use Effect.try, Effect.tryPromise or a Schema.",
      "MemberExpression[object.name='Data'][property.name='TaggedError']":
        "Use Schema.TaggedError, which can also be sent and read.",
      "MemberExpression[object.name='Effect'][property.name=/^run/]":
        "Give the effect back. The app is what runs it.",
    }),
  },
  {
    files: ["src/**/index.ts"],
    rules: restricted({
      "ExportAllDeclaration[exported=null]":
        'Export the module under its name: export * as Plugin from "./plugin".',
      ExportNamedDeclaration:
        'Export the module under its name: export * as Plugin from "./plugin".',
    }),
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

/** The rules of a package. See "Packages" in `AGENTS.md`. */
export function packageLint(...more: TypedFlatConfigItem[]): Lint {
  return studioLint({}, ...effectStyle, ...more);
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
