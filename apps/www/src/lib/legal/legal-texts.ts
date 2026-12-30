import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { LegalPage } from "@shikanime-studio/design/legal";
import type { LegalText } from "./legal-text";
import { languages } from "@shikanime-studio/design/i18n/languages";
import { legalPages } from "@shikanime-studio/design/legal";

const texts = import.meta.glob<typeof LegalText.Type>(
  "../../content/legal/*/*.md",
  {
    import: "default",
  },
);

const fileOf = (page: LegalPage, language: Language) =>
  `../../content/legal/${language}/${page}.md`;

/** The files that are missing, of a page in a language. */
export const missingTexts: readonly string[] = legalPages
  .flatMap((page) => languages.map(({ code }) => fileOf(page, code)))
  .filter((file) => !(file in texts));

/** The page of that name, or nothing for a name that no page has. */
export const legalPageOf = (name: string): LegalPage | undefined =>
  legalPages.find((page) => page === name);

/** The text of a page, which is loaded when it is opened. */
export const loadLegalText = async (page: LegalPage, language: Language) =>
  texts[fileOf(page, language)]?.();
