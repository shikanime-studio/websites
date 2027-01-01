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
  { ignores: ["public/sw.js"] },
  studioWordsLint,
  failureLint,
  platformLint,
  smallFunctionsLint,
  choicesLint,
  commentsLint(),
);
