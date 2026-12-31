import type { Linter } from "eslint";
import type { Case } from "./rules/file-name";
import pluginRouter from "@tanstack/eslint-plugin-router";
import { directSetting } from "./direct-setting";
import { hiddenChoice } from "./hidden-choice";
import { hostImport } from "./host-import";
import { iconTooltip } from "./icon-tooltip";
import { leavingMarker } from "./leaving-marker";
import { codeRules, componentRules, onlyTests } from "./lint-rules";
import { loadingPicture } from "./loading-picture";
import { namedFailure } from "./named-failure";

export { smallFunctionsLint } from "./lint-rules";

type Lint = Linter.Config[];

/** What no workspace wants linted: installed, built and reported files. */
const ignored = [
  "**/node_modules/**",
  "**/dist/**",
  "**/coverage/**",
  "**/*.min.*",
  "blob-report/**",
  "build/**",
  ".output/**",
  ".tanstack/**",
  ".wrangler/**",
  "playwright-report/**",
  "test-results/**",
];

const nameOf = (files: string[], way: Case): Linter.Config => ({
  files,
  rules: { "files/name": ["error", way] },
});

/** How files are called, by the folder they are in. See `apps/AGENTS.md`. */
const named: Linter.Config[] = [
  nameOf(
    ["src/{lib,rpc,i18n,workers,data,scripts,testings}/**/*.{ts,tsx}"],
    "kebab",
  ),
  // Each is called after the component it holds. What is not one is elsewhere.
  nameOf(["src/components/**/*.{ts,tsx}"], "pascal"),
  nameOf(["src/hooks/**/*.{ts,tsx}"], "camel"),
  nameOf(["scripts/**/*", "tests/**/*.ts"], "kebab"),
];

const only = "ExportNamedDeclaration[declaration.type='FunctionDeclaration']";

/** More ways through a component than this, and it does several jobs. */
const MostBranches = 12;
/** In lines with something in them. */
const LongestComponent = 150;

/** One small component to a file, in the folder of its subject. */
const components: Linter.Config[] = [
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
          message:
            "Put it in the folder of its subject. See .agents/skills/add-component/SKILL.md.",
        },
      ],
    },
  },
];

/**
 * An icon alone says too little: every key without words says what it does. And
 * what leaves the app is marked, and a picture that loads says so.
 */
const says: Linter.Config = {
  files: ["src/**/*.tsx"],
  plugins: {
    studio: {
      rules: {
        "icon-tooltip": iconTooltip,
        "leaving-marker": leavingMarker,
        "loading-picture": loadingPicture,
      },
    },
  },
  rules: {
    "studio/icon-tooltip": "error",
    "studio/leaving-marker": "error",
    "studio/loading-picture": "error",
  },
};

/**
 * What fails is never dropped unseen. A workspace takes this once it follows:
 * see the skill `handle-errors`.
 */
export const failureLint: Linter.Config = {
  files: ["src/**/*.{ts,tsx}"],
  ignores: onlyTests,
  plugins: { failures: { rules: { "named-failure": namedFailure } } },
  rules: { "failures/named-failure": "error" },
};

/**
 * What an app decides stands in one place. A workspace takes this once it
 * follows: see the skill `add-setting`.
 */
export const choicesLint: Linter.Config = {
  files: ["src/**/*.{ts,tsx}"],
  ignores: [...onlyTests, "src/lib/policy.ts", "src/usual.ts"],
  plugins: { choices: { rules: { "hidden-choice": hiddenChoice } } },
  rules: { "choices/hidden-choice": "error" },
};

/**
 * One file knows who runs an app. An app takes this once it follows: see "Where
 * an app runs" in `.agents/skills/add-setting/SKILL.md`.
 */
export const platformLint: Linter.Config = {
  files: ["src/**/*.{ts,tsx}"],
  ignores: [...onlyTests, "src/platform.ts"],
  plugins: { platform: { rules: { "host-import": hostImport } } },
  rules: { "platform/host-import": "error" },
};

/** What an app is told where it runs goes through the Config of Effect. */
const settings: Linter.Config = {
  files: ["src/**/*.{ts,tsx}"],
  ignores: onlyTests,
  plugins: { settings: { rules: { "direct-setting": directSetting } } },
  rules: { "settings/direct-setting": "error" },
};

const common: Linter.Config[] = [
  { ignores: ignored },
  {
    // A cast says what something is without looking. What comes in is read
    // with a schema, and the rest is for the compiler to work out. Tests may
    // still pass off a stand-in as the real thing.
    files: ["src/**/*.{ts,tsx}"],
    ignores: onlyTests,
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
    files: onlyTests,
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "MemberExpression[property.name='only']",
          message: "The others would no longer run.",
        },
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
): NonNullable<Linter.Config["rules"]> => ({
  "no-restricted-syntax": [
    "error",
    ...Object.entries(because).map(([selector, message]) => ({
      selector,
      message,
    })),
  ],
});

/** A package is written, and is used, like a package of Effect. */
const effectStyle: Linter.Config[] = [
  nameOf(["src/**/*.{ts,tsx}"], "kebab"),
  {
    // A schema and its type share a name. The compiler refuses the rest.
    files: ["src/**/*.ts"],
    rules: { "ts/no-redeclare": "off" },
  },
  {
    files: ["src/**/*.ts"],
    ignores: onlyTests,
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

/** What a workspace adds whose components are written in React. */
export const reactLint: Lint = componentRules;

/** The rules every workspace starts from, then its own `more`. */
export function studioLint(...more: Array<Linter.Config | Lint>): Lint {
  return [...codeRules, ...common, ...more.flat()];
}

/** The rules of a package. See the skill `write-package`. */
export function packageLint(...more: Linter.Config[]): Lint {
  return studioLint(...effectStyle, ...more);
}

/** The rules of an app on TanStack Start. */
export function appLint(...more: Linter.Config[]): Lint {
  return studioLint(
    reactLint,
    {
      files: ["**/routeTree.gen.ts"],
      rules: { "eslint-comments/no-unlimited-disable": "off" },
    },
    {
      files: ["**/routes/**/*.{ts,tsx}"],
      rules: { "react/fast-refresh": "off" },
    },
    ...more,
    ...pluginRouter.configs["flat/recommended"],
  );
}
