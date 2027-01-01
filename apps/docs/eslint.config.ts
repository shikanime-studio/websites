import {
  appLint,
  choicesLint,
  smallFunctionsLint,
} from "@shikanime-studio/config/eslint";

export default appLint(smallFunctionsLint, choicesLint);
