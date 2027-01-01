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
    // A legal text, in English only until someone who can answers for it.
    files: ["src/routes/privacy-notices.tsx"],
    rules: { "no-restricted-syntax": "off" },
  },
);
