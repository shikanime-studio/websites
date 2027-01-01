import {
  appLint,
  choicesLint,
  commentsLint,
  platformLint,
  smallFunctionsLint,
} from "@shikanime-studio/config/eslint";
import { studioWordsLint } from "@shikanime-studio/design/eslint";

export default appLint(
  studioWordsLint,
  platformLint,
  smallFunctionsLint,
  choicesLint,
  commentsLint(),
  {
    // Its pages have no Effect, to stay small. See AGENTS.md.
    rules: { "settings/direct-setting": "off" },
  },
);
