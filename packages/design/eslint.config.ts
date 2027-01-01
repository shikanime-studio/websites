// By its path: `config` is built on this package, so it can't be a dependency.
import {
  choicesLint,
  codeRules,
  commentsLint,
  componentRules,
  smallFunctionsLint,
} from "../config/src/lint-rules";

export default [
  // Built from `studio.ts` by `pnpm build:theme`.
  { ignores: ["src/theme/studio.js"] },
  ...codeRules,
  ...componentRules,
  choicesLint,
  commentsLint({ isInDocs: true }),
  smallFunctionsLint,
];
