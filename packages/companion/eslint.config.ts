import {
  choicesLint,
  packageLint,
  smallFunctionsLint,
} from "@shikanime-studio/config/eslint";

export default packageLint(choicesLint, smallFunctionsLint);
