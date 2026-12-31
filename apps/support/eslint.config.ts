import {
  appLint,
  choicesLint,
  failureLint,
  platformLint,
  smallFunctionsLint,
} from "@shikanime-studio/config/eslint";
import { studioWordsLint } from "@shikanime-studio/design/eslint";

export default appLint(
  studioWordsLint,
  failureLint,
  smallFunctionsLint,
  choicesLint,
  platformLint,
);
