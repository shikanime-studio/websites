import {
  choicesLint,
  smallFunctionsLint,
  studioLint,
} from "@shikanime-studio/config/eslint";

export default studioLint(choicesLint, smallFunctionsLint);
