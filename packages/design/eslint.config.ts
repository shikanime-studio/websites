import antfu from "@antfu/eslint-config";

export default antfu(
  {
    astro: true,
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
    ignores: [
      "node_modules/**",
      // Built by `astryx theme build`.
      "src/theme/studio.css",
      "src/theme/studio.js",
      "src/theme/studio*.d.ts",
    ],
  },
  {
    files: ["**/*.css", "**/*.json"],
    rules: {
      "format/prettier": "off",
      "jsonc/sort-keys": "off",
    },
  },
);
