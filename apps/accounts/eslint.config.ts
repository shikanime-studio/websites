import {
  appLint,
  choicesLint,
  commentsLint,
  failureLint,
  platformLint,
  smallFunctionsLint,
} from "@shikanime-studio/config/eslint";
import { studioWordsLint } from "@shikanime-studio/design/eslint";

export default appLint(
  studioWordsLint,
  failureLint,
  platformLint,
  smallFunctionsLint,
  choicesLint,
  commentsLint(),
  {
    files: ["**/routes/consent.tsx"],
    rules: {
      // tsc's TS4111 requires bracket access on index-signature records.
      "dot-notation": "off",
    },
  },
);
