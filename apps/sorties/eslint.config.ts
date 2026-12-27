import { appLint } from "@shikanime-studio/config/eslint";
import { studioWordsLint } from "@shikanime-studio/design/i18n/lint";

export default appLint({ ignores: ["public/sw.js"] }, studioWordsLint);
