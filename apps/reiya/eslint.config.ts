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
    // A legal text, in English only until someone who can answers for it.
    files: ["src/routes/privacy-notices.tsx"],
    rules: { "no-restricted-syntax": "off" },
  },
);
