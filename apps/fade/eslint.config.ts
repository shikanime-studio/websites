import {
  appLint,
  failureLint,
  platformLint,
} from "@shikanime-studio/config/eslint";
import { studioWordsLint } from "@shikanime-studio/design/eslint";

export default appLint(studioWordsLint, failureLint, platformLint);
