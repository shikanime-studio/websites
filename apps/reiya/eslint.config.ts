import antfu from "@antfu/eslint-config";
import { studioWordsLint } from "@shikanime-studio/design/i18n/lint";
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
    ignores: ["dist/**", ".wrangler/**", ".tanstack/**", ".output/**"],
  },
  {
    files: ["**/*.css", "**/*.json", "**/*.jsonc"],
    rules: {
      "format/prettier": "off",
      "jsonc/sort-keys": "off",
    },
  },
  {
    files: ["**/routeTree.gen.ts"],
    rules: {
      "eslint-comments/no-unlimited-disable": "off",
    },
  },
  {
    files: ["**/routes/**/*.{ts,tsx}"],
    rules: {
      "react-refresh/only-export-components": "off",
    },
  },
  studioWordsLint,
  {
    // A legal text, in English only until someone who can answers for it.
    files: ["src/routes/privacy-notices.tsx"],
    rules: { "no-restricted-syntax": "off" },
  },
  ...pluginRouter.configs["flat/recommended"],
);
