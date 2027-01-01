import {
  choicesLint,
  reactLint,
  smallFunctionsLint,
  studioLint,
} from "@shikanime-studio/config/eslint";

export default studioLint(choicesLint, reactLint, smallFunctionsLint);
