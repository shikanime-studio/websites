import {
  choicesLint,
  commentsLint,
  reactLint,
  smallFunctionsLint,
  studioLint,
} from "@shikanime-studio/config/eslint";

export default studioLint(
  choicesLint,
  commentsLint({ isInDocs: true }),
  reactLint,
  smallFunctionsLint,
);
