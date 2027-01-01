import {
  choicesLint,
  commentsLint,
  smallFunctionsLint,
  studioLint,
} from "@shikanime-studio/config/eslint";

export default studioLint(
  choicesLint,
  commentsLint({ isInDocs: true }),
  smallFunctionsLint,
);
