import { defineConfig } from "@shikanime-studio/eslint-config";

export default defineConfig({
  router: true,
  overrides: [
    {
      files: ["**/*.ts", "**/*.tsx"],
      rules: {
        // Hex literals in this app are byte-level colour values, written in the
        // case the source data uses. Re-casing them obscures the mapping.
        "unicorn/number-literal-case": "off",
      },
    },
  ],
});
