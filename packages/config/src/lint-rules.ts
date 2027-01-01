import type { ESLint, Linter } from "eslint";
import comments from "@eslint-community/eslint-plugin-eslint-comments";
import reactHooks from "eslint-plugin-react-hooks";
import * as ts from "typescript-eslint";
import { hiddenChoice } from "./hidden-choice";
import { a11yRules } from "./rules/a11y";
import { echo } from "./rules/echo";
import { fileName } from "./rules/file-name";
import { modernRules } from "./rules/modern";
import { oneName } from "./rules/one-name";
import { orderRules } from "./rules/order";
import { reactRules } from "./rules/react";

type Rules = NonNullable<Linter.Config["rules"]>;

const code = "**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}";
const typed = "**/*.{ts,mts,cts,tsx}";
const tests = ["**/*.spec.{ts,tsx}", "**/*.test.{ts,tsx}"];

const spaces = /\s+/;

/** Rules that need no options, as errors or as warnings. */
const all = (
  prefix: string,
  names: string,
  level: Linter.StringSeverity = "error",
): Rules =>
  Object.fromEntries(
    names
      .trim()
      .split(spaces)
      .map((name) => [prefix + name, level]),
  );

const isPlugin = (value: unknown): value is ESLint.Plugin =>
  typeof value === "object" && value !== null && "rules" in value;

/** Plugins come typed for other versions of ESLint, or not at all. */
function plugin(value: unknown): ESLint.Plugin {
  if (!isPlugin(value)) throw new TypeError("Expected a plugin of ESLint");
  return value;
}

/** What scripts that the compiler does not read may use without an import. */
const known = Object.fromEntries(
  ["Buffer", "URL", "URLSearchParams", "clearTimeout", "console", "crypto"]
    .concat("document", "fetch", "globalThis", "process", "setTimeout")
    .concat("window", "AbortSignal", "Response", "Request", "navigator")
    .map((name) => [name, "readonly" as const]),
);

const everywhere = ["global", "self"].map((name) => ({
  name,
  message: "Use `globalThis` instead.",
}));
const imported = (name: string, from: string) => ({
  name,
  message: `Import it from "node:${from}".`,
});

const language: Rules = {
  ...all(
    "",
    `array-callback-return block-scoped-var constructor-super default-case-last
    no-alert no-array-constructor no-async-promise-executor no-caller
    no-case-declarations no-class-assign no-compare-neg-zero no-const-assign
    no-control-regex no-debugger no-delete-var no-dupe-args
    no-dupe-class-members no-dupe-keys no-duplicate-case
    no-empty-character-class no-empty-pattern no-eval no-ex-assign
    no-extend-native no-extra-bind no-extra-boolean-cast no-fallthrough
    no-func-assign no-global-assign no-implied-eval no-import-assign
    no-invalid-regexp no-irregular-whitespace no-iterator no-lone-blocks
    no-loss-of-precision no-misleading-character-class no-multi-str no-new
    no-new-func no-new-native-nonconstructor no-new-wrappers no-obj-calls
    no-octal no-octal-escape no-proto no-prototype-builtins no-regex-spaces
    no-self-compare no-sequences no-shadow-restricted-names no-sparse-arrays
    no-template-curly-in-string no-this-before-super no-throw-literal no-undef
    no-undef-init no-unexpected-multiline no-unmodified-loop-condition
    no-unreachable no-unreachable-loop no-unsafe-finally no-unsafe-negation
    no-useless-backreference no-useless-call no-useless-catch
    no-useless-computed-key no-useless-constructor no-useless-escape no-useless-rename
    no-useless-return no-var no-with prefer-exponentiation-operator prefer-object-has-own
    prefer-promise-reject-errors prefer-rest-params prefer-spread
    prefer-template symbol-description unicode-bom vars-on-top yoda`,
  ),
  "accessor-pairs": "error",
  "dot-notation": "error",
  eqeqeq: ["error", "smart"],
  "new-cap": ["error", { capIsNew: false }],
  "no-cond-assign": ["error", "always"],
  "no-console": ["error", { allow: ["warn", "error"] }],
  // One line for the types of a module and one for its values, as before.
  "no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],
  "no-empty": ["error", { allowEmptyCatch: true }],
  "no-labels": "error",
  "no-redeclare": ["error", { builtinGlobals: false }],
  "no-restricted-globals": [
    "error",
    ...everywhere,
    imported("Buffer", "buffer"),
    imported("process", "process"),
  ],
  "no-restricted-imports": [
    "error",
    {
      patterns: [
        {
          group: ["**/dist/**", "**/node_modules/**"],
          message: "Import the package by its name.",
        },
      ],
    },
  ],
  "no-restricted-properties": [
    "error",
    ...["__proto__", "__defineGetter__", "__defineSetter__"]
      .concat("__lookupGetter__", "__lookupSetter__")
      .map((property) => ({ property, message: "Use the ones of `Object`." })),
  ],
  "no-restricted-syntax": [
    "error",
    "TSEnumDeclaration[const=true]",
    "TSExportAssignment",
  ],
  "no-self-assign": "error",
  "no-unneeded-ternary": ["error", { defaultAssignment: false }],
  "no-unused-expressions": [
    "error",
    { allowShortCircuit: true, allowTaggedTemplates: true, allowTernary: true },
  ],
  "no-unused-vars": [
    "error",
    {
      argsIgnorePattern: "^_",
      caughtErrors: "none",
      ignoreRestSiblings: true,
      varsIgnorePattern: "^_",
    },
  ],
  "no-use-before-define": ["error", { classes: false, functions: false }],
  "object-shorthand": ["error", "always", { avoidQuotes: true }],
  "one-var": ["error", { initialized: "never" }],
  "prefer-arrow-callback": "error",
  "prefer-const": [
    "error",
    { destructuring: "all", ignoreReadBeforeAssign: true },
  ],
  "prefer-regex-literals": ["error", { disallowRedundantWrapping: true }],
  "use-isnan": ["error", { enforceForIndexOf: true }],
  "valid-typeof": ["error", { requireStringLiterals: true }],
};

/** What the compiler sees by itself, or a rule for types sees better. */
const compiled = `constructor-super no-array-constructor no-class-assign
  no-const-assign no-dupe-args no-dupe-class-members no-dupe-keys
  no-func-assign no-import-assign no-new-native-nonconstructor no-obj-calls
  no-redeclare no-this-before-super no-undef no-unreachable
  no-unsafe-negation no-unused-expressions no-unused-vars
  no-use-before-define no-useless-constructor no-with`;

const { "no-unused-vars": unused = "error" } = language;

const types: Rules = {
  ...all("", compiled, "off"),
  ...all(
    "ts/",
    `no-array-constructor no-dupe-class-members no-duplicate-enum-values
    no-extra-non-null-assertion no-import-type-side-effects no-misused-new
    no-namespace no-non-null-asserted-nullish-coalescing
    no-non-null-asserted-optional-chain no-require-imports no-this-alias
    no-unnecessary-type-constraint no-unsafe-declaration-merging
    no-unsafe-function-type no-wrapper-object-types prefer-as-const
    prefer-literal-enum-member prefer-namespace-keyword`,
  ),
  "ts/ban-ts-comment": [
    "error",
    { "ts-expect-error": "allow-with-description" },
  ],
  "ts/consistent-type-definitions": ["error", "interface"],
  "ts/consistent-type-imports": [
    "error",
    { disallowTypeAnnotations: false, fixStyle: "separate-type-imports" },
  ],
  "ts/method-signature-style": ["error", "property"],
  "ts/no-empty-object-type": ["error", { allowInterfaces: "always" }],
  "ts/no-redeclare": ["error", { builtinGlobals: false }],
  "ts/no-unused-expressions": language["no-unused-expressions"],
  "ts/no-unused-vars": unused,
  "ts/no-use-before-define": ["error", { classes: false, functions: false }],
};

/** Every rule of a plugin of our own. */
const own = (prefix: string, rules: object): Rules =>
  all(`${prefix}/`, Object.keys(rules).join(" "));

/** The rules for all code, whoever wrote it for what. */
export const codeRules: Linter.Config[] = [
  {
    files: [code],
    languageOptions: {
      globals: known,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    linterOptions: { reportUnusedDisableDirectives: true },
    plugins: {
      "eslint-comments": plugin(comments),
      files: { rules: { name: fileName } },
      modern: { rules: modernRules },
      names: { rules: { "one-name": oneName } },
      order: { rules: orderRules },
    },
    rules: {
      ...language,
      ...all(
        "eslint-comments/",
        "no-aggregating-enable no-duplicate-disable no-unlimited-disable no-unused-enable",
      ),
      ...own("modern", modernRules),
      ...own("order", orderRules),
      "names/one-name": "error",
    },
  },
  {
    files: [typed],
    languageOptions: { parser: ts.parser },
    plugins: { ts: plugin(ts.plugin) },
    rules: types,
  },
  {
    files: ["**/*.d.{ts,mts,cts}"],
    rules: {
      "eslint-comments/no-unlimited-disable": "off",
      "no-restricted-syntax": "off",
      "ts/no-unused-vars": "off",
    },
  },
  {
    files: ["**/scripts/**", "**/*.config.*", "**/*.config.*.*"],
    rules: { "no-console": "off" },
  },
  {
    files: tests,
    rules: {
      "modern/static-regex": "off",
      "no-restricted-globals": [
        "error",
        ...everywhere,
        imported("Buffer", "buffer"),
      ],
    },
  },
];

const components: Rules = {
  ...own("react", reactRules),
  ...all(
    "react-hooks/",
    `rules-of-hooks config error-boundaries component-hook-factories gating
    globals immutability preserve-manual-memoization purity refs
    set-state-in-effect set-state-in-render static-components use-memo`,
  ),
  ...all(
    "react-hooks/",
    "exhaustive-deps unsupported-syntax incompatible-library",
    "warn",
  ),
};

/** The rules for components, with those of the React compiler. */
export const componentRules: Linter.Config[] = [
  {
    files: [code],
    plugins: {
      react: { rules: reactRules },
      "react-hooks": plugin(reactHooks),
    },
    rules: components,
  },
  {
    files: ["**/*.{jsx,tsx}"],
    plugins: { a11y: { rules: a11yRules } },
    rules: own("a11y", a11yRules),
  },
];

/** Tests, and what only they use. */
export const onlyTests = [
  "**/*.spec.ts",
  "**/*.spec.tsx",
  "**/*-fixture.ts",
  "**/testings/**",
];

/** In lines with code in them. */
const LongestFunction = 50;

/**
 * A long function is made of smaller ones, whose names say what each part does.
 * A workspace takes this once it follows: see the skill `write-code`.
 */
export const smallFunctionsLint: Linter.Config = {
  files: ["src/**/*.{ts,tsx}"],
  ignores: onlyTests,
  rules: {
    "max-lines-per-function": [
      "error",
      { max: LongestFunction, skipBlankLines: true, skipComments: true },
    ],
  },
};

/**
 * What an app decides stands in one place. Every workspace takes this: see the
 * skill `add-setting`.
 */
export const choicesLint: Linter.Config = {
  files: ["src/**/*.{ts,tsx}"],
  ignores: [...onlyTests, "src/lib/policy.ts", "src/usual.ts"],
  plugins: { choices: { rules: { "hidden-choice": hiddenChoice } } },
  rules: { "choices/hidden-choice": "error" },
};

export interface CommentsOptions {
  /** Whether Docs shows the comments of its exports, as it does for packages. */
  readonly isInDocs?: boolean;
}

/**
 * A comment says what the code does not. A workspace takes this once it
 * follows: see the skill `write-code`.
 */
export const commentsLint = ({
  isInDocs = false,
}: CommentsOptions = {}): Linter.Config => ({
  files: [code],
  plugins: { comments: { rules: { echo } } },
  rules: { "comments/echo": isInDocs ? ["error", "exports"] : "error" },
});
