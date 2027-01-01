import {
  choicesLint,
  reactLint,
  smallFunctionsLint,
  studioLint,
} from "@shikanime-studio/config/eslint";

export default studioLint(reactLint, choicesLint, smallFunctionsLint);
