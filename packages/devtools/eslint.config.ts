import {
  choicesLint,
  commentsLint,
  reactLint,
  smallFunctionsLint,
  studioLint,
} from "@shikanime-studio/config/eslint";

export default studioLint(
  reactLint,
  choicesLint,
  commentsLint({ isInDocs: true }),
  smallFunctionsLint,
);
