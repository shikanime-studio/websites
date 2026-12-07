import { defineConfig } from "@shikanime-studio/eslint-config";

export default defineConfig({
  router: true,
  overrides: [
    {
      files: ["src/routes/consent.tsx"],
      rules: {
        // The consent query arrives as an index-signature record, so tsc's
        // TS4111 requires bracket access here. Dot notation is not available.
        "dot-notation": "off",
      },
    },
  ],
});
