import {
  reactLint,
  smallFunctionsLint,
  studioLint,
} from "@shikanime-studio/config/eslint";

export default studioLint(reactLint, smallFunctionsLint);
