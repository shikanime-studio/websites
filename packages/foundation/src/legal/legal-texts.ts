import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { LegalPage } from "@shikanime-studio/design/legal";
import type { LegalText } from "./legal-text";
import { languages } from "@shikanime-studio/design/i18n/languages";
import { legalPages } from "@shikanime-studio/design/legal";

const texts = import.meta.glob<typeof LegalText.Type>("./texts/*/*.md", {
  import: "default",
});

const fileOf = (page: LegalPage, language: Language) =>
  `./texts/${language}/${page}.md`;

/** The files that are missing, of a page in a language. */
export const missingTexts: readonly string[] = legalPages
  .flatMap((page) => languages.map(({ code }) => fileOf(page, code)))
  .filter((file) => !(file in texts));

/** A legal page as it is read: which one, in which language, and its text. */
export interface OpenLegalPage {
  readonly page: LegalPage;
  readonly language: Language;
  readonly text: typeof LegalText.Type;
}

/**
 * The page of that name, whose text is loaded when it is opened. Nothing for a
 * name that no page has.
 */
export async function findLegalPage(
  name: string,
  language: Language,
): Promise<OpenLegalPage | undefined> {
  const page = legalPages.find((each) => each === name);
  const text = page && (await texts[fileOf(page, language)]?.());
  return page && text && { page, language, text };
}
