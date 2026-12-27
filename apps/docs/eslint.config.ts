import { studioLint } from "@shikanime-studio/config/eslint";

export default studioLint(
  { formatters: false, react: true },
  {
    ignores: [
      "build/**",
      ".docusaurus/**",
      "src/css/**",
      "src/worker-configuration.d.ts",
    ],
  },
);
