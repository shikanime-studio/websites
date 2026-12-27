import { appLint } from "@shikanime-studio/config/eslint";
import { studioWordsLint } from "@shikanime-studio/design/i18n/lint";

export default appLint(studioWordsLint, {
  files: ["**/routes/consent.tsx"],
  rules: {
    // tsc's TS4111 requires bracket access on index-signature records.
    "dot-notation": "off",
  },
});
