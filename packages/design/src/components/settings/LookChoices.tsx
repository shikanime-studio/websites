import type { PageInLanguages } from "./LanguageChoices";
import { LanguageChoices } from "./LanguageChoices";
import { ThemeChoices } from "./ThemeChoices";

/** The theme and the language, first in what the key of the settings opens. */
export function LookChoices({
  page,
  isTranslated = true,
}: {
  /** The page, where it has an address in each language. */
  page?: PageInLanguages;
  /** `false` for a site in one language, which has none to choose. */
  isTranslated?: boolean;
}) {
  return (
    <>
      <ThemeChoices />
      {isTranslated && <LanguageChoices {...(page ? { page } : {})} />}
    </>
  );
}
