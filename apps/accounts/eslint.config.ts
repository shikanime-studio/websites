import {
  appLint,
  choicesLint,
  failureLint,
  smallFunctionsLint,
} from "@shikanime-studio/config/eslint";
import { studioWordsLint } from "@shikanime-studio/design/eslint";

export default appLint(
  studioWordsLint,
  failureLint,
  smallFunctionsLint,
  choicesLint,
  {
    files: ["**/routes/consent.tsx"],
    rules: {
      // tsc's TS4111 requires bracket access on index-signature records.
      "dot-notation": "off",
    },
  },
);
