import { choicesLint, commentsLint, studioLint } from "./src/eslint.ts";

export default studioLint(choicesLint, commentsLint({ isInDocs: true }), {
  // What tools read as they start, before there is any Effect.
  rules: { "settings/direct-setting": "off" },
});
