import {
  appLint,
  choicesLint,
  commentsLint,
  smallFunctionsLint,
} from "@shikanime-studio/config/eslint";

export default appLint(smallFunctionsLint, choicesLint, commentsLint());
