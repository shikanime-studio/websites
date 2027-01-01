import {
  choicesLint,
  packageLint,
  smallFunctionsLint,
} from "@shikanime-studio/config/eslint";

export default packageLint(choicesLint, smallFunctionsLint, {
  // A program of its own: it runs its effects, for modules that know promises.
  files: ["src/sealed/**"],
  rules: { "no-restricted-syntax": "off" },
});
