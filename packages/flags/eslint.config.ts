import { defineConfig } from "@shikanime-studio/eslint-config";

export default defineConfig({
  manifest: "library",
  overrides: [
    {
      // Markdown is formatted by rumdl in treefmt; Prettier disagrees with it
      // about blank lines inside lists.
      files: ["**/*.md"],
      rules: { "format/prettier": "off" },
    },
  ],
});
