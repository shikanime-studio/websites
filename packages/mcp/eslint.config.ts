import { studioLint } from "@shikanime-studio/config/eslint";

export default studioLint(
  {},
  {
    // Browser tests start the program with what their own shell has.
    files: ["src/testing.ts"],
    rules: { "settings/direct-setting": "off" },
  },
);
