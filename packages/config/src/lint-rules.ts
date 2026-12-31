import type { ESLint, Linter } from "eslint";
import e18e from "@e18e/eslint-plugin";
import comments from "@eslint-community/eslint-plugin-eslint-comments";
import react from "@eslint-react/eslint-plugin";
import jsxA11y from "eslint-plugin-jsx-a11y";
import perfectionist from "eslint-plugin-perfectionist";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import { configs as regexp } from "eslint-plugin-regexp";
import unicorn from "eslint-plugin-unicorn";
import * as ts from "typescript-eslint";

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
    no-useless-computed-key no-useless-constructor no-useless-rename
    no-useless-return no-var no-with prefer-exponentiation-operator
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

const natural = { order: "asc", type: "natural" } as const;

const order: Rules = {
  "perfectionist/sort-exports": ["error", natural],
  "perfectionist/sort-imports": [
    "error",
    {
      ...natural,
      groups: [
        "type-import",
        ["type-parent", "type-sibling", "type-index", "type-internal"],
        ...["value-builtin", "value-external", "value-internal"],
        ["value-parent", "value-sibling", "value-index"],
        ...["side-effect", "ts-equals-import", "unknown"],
      ],
      newlinesBetween: "ignore",
      newlinesInside: "ignore",
    },
  ],
  "perfectionist/sort-named-exports": ["error", natural],
  "perfectionist/sort-named-imports": ["error", natural],
};

const modern: Rules = {
  ...all(
    "e18e/",
    `prefer-array-at prefer-array-from-map prefer-array-some prefer-date-now
    prefer-includes prefer-nullish-coalescing prefer-object-has-own
    prefer-regex-test prefer-static-regex
    prefer-timer-args prefer-url-canparse`,
  ),
  ...all(
    "unicorn/",
    `consistent-empty-array-spread error-message escape-case new-for-builtins
    no-instanceof-builtins no-new-array no-new-buffer
    prefer-dom-node-text-content prefer-includes prefer-node-protocol
    prefer-number-properties prefer-string-starts-ends-with prefer-type-error`,
  ),
};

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
      e18e: plugin(e18e),
      "eslint-comments": plugin(comments),
      perfectionist: plugin(perfectionist),
      unicorn: plugin(unicorn),
    },
    rules: {
      ...language,
      ...all(
        "eslint-comments/",
        "no-aggregating-enable no-duplicate-disable no-unlimited-disable no-unused-enable",
      ),
      ...order,
      ...modern,
    },
  },
  { files: [code], ...regexp["flat/recommended"] },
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
      "e18e/prefer-static-regex": "off",
      "no-restricted-globals": [
        "error",
        ...everywhere,
        imported("Buffer", "buffer"),
      ],
    },
  },
];

/** One of the plugins that the plugin for React is made of. */
function part(name: string): ESLint.Plugin {
  const { all: every } = react.configs;
  const parts: object =
    "plugins" in every && typeof every.plugins === "object" && every.plugins
      ? every.plugins
      : {};
  return plugin(new Map(Object.entries(parts)).get(`@eslint-react/${name}`));
}

const components: Rules = {
  ...all(
    "react/",
    `no-access-state-in-setstate no-component-will-mount
    no-component-will-receive-props no-component-will-update no-create-ref
    no-default-props no-direct-mutation-state no-missing-key
    no-nested-component-definitions no-nested-lazy-component-declarations
    no-prop-types no-redundant-should-component-update no-string-refs
    prefer-namespace-import`,
  ),
  ...all(
    "react/",
    `jsx-key-before-spread jsx-no-comment-textnodes no-array-index-key
    no-children-count no-children-for-each no-children-map no-children-only
    no-children-to-array no-clone-element no-context-provider no-forward-ref
    no-set-state-in-component-did-mount no-set-state-in-component-did-update
    no-set-state-in-component-will-update no-unnecessary-use-prefix
    no-unsafe-component-will-mount no-unsafe-component-will-receive-props
    no-unsafe-component-will-update no-unused-class-component-members
    no-use-context no-useless-forward-ref prefer-use-state-lazy-initialization`,
    "warn",
  ),
  ...all(
    "react-dom/",
    `no-dangerously-set-innerhtml-with-children no-find-dom-node no-flush-sync
    no-hydrate no-namespace no-render no-render-return-value no-use-form-state
    no-void-elements-with-children`,
  ),
  ...all(
    "react-dom/",
    "no-dangerously-set-innerhtml no-script-url no-unsafe-iframe-sandbox",
    "warn",
  ),
  "react-rsc/function-definition": "error",
  "react-hooks-extra/no-direct-set-state-in-use-effect": "warn",
  ...all("react-naming-convention/", "context-name ref-name use-state", "warn"),
  ...all(
    "react-web-api/",
    `no-leaked-event-listener no-leaked-interval no-leaked-resize-observer
    no-leaked-timeout`,
    "warn",
  ),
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
  "react-refresh/only-export-components": [
    "error",
    { allowConstantExport: true },
  ],
};

/** The rules for components, with those of the React compiler. */
export const componentRules: Linter.Config[] = [
  {
    files: [code],
    plugins: {
      react: plugin(react),
      "react-dom": part("dom"),
      "react-hooks": plugin(reactHooks),
      "react-hooks-extra": part("hooks-extra"),
      "react-naming-convention": part("naming-convention"),
      "react-refresh": plugin(reactRefresh),
      "react-rsc": part("rsc"),
      "react-web-api": part("web-api"),
    },
    rules: components,
  },
  { ...jsxA11y.flatConfigs.recommended, files: ["**/*.{jsx,tsx}"] },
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
 * A workspace takes this once it follows: see "Small functions" in `AGENTS.md`.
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
