import {
  smallFunctionsLint,
  studioLint,
} from "@shikanime-studio/config/eslint";

export default studioLint(smallFunctionsLint, {
  // Browser tests start the program with what their own shell has.
  files: ["src/testings/assistant.ts"],
  rules: { "settings/direct-setting": "off" },
});
