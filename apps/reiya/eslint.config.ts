import { appLint } from "@shikanime-studio/config/eslint";
import { studioWordsLint } from "@shikanime-studio/design/i18n/lint";

export default appLint(studioWordsLint, {
  // A legal text, in English only until someone who can answers for it.
  files: ["src/routes/privacy-notices.tsx"],
  rules: { "no-restricted-syntax": "off" },
});
