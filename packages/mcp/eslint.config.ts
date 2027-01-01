import {
  choicesLint,
  commentsLint,
  smallFunctionsLint,
  studioLint,
} from "@shikanime-studio/config/eslint";

export default studioLint(
  choicesLint,
  commentsLint({ isInDocs: true }),
  smallFunctionsLint,
  {
    // Browser tests start the program with what their own shell has.
    files: ["src/testings/assistant.ts"],
    rules: { "settings/direct-setting": "off" },
  },
);
