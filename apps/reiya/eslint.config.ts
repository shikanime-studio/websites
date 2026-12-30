import { appLint, failureLint } from "@shikanime-studio/config/eslint";
import { studioWordsLint } from "@shikanime-studio/design/eslint";

export default appLint(studioWordsLint, failureLint, {
  // A legal text, in English only until someone who can answers for it.
  files: ["src/routes/privacy-notices.tsx"],
  rules: { "no-restricted-syntax": "off" },
});
