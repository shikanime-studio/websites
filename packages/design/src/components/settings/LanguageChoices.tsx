import type { Language } from "../../i18n/languages";
import { useId } from "react";
import { languageCookie } from "../../i18n/cookie";
import { chooseLanguage, useLanguage } from "../../i18n/current";
import { languages } from "../../i18n/languages";
import { pathIn } from "../../i18n/paths";
import { useStudioWords } from "../../i18n/words";
import { RouterLink } from "../../router/RouterLink";
import { Choices } from "./Choices";

/** A page that has an address in each language. */
export interface PageInLanguages {
  /** The language of the page. */
  language: Language;
  /** The address of the page, in any language. */
  path: string;
}

const labels = new Map(languages.map(({ code, label }) => [code, label]));

/** The language, in every app. */
export function LanguageChoices({ page }: { page?: PageInLanguages }) {
  const words = useStudioWords();
  const name = useId();
  const chosen = useLanguage();
  return page ? (
    <LanguageLinks {...page} />
  ) : (
    <Choices
      chosen={chosen}
      labelOf={(code) => labels.get(code) ?? code}
      langOf={(code) => code}
      name={name}
      onChoose={chooseLanguage}
      title={words.language}
      values={languages.map(({ code }) => code)}
    />
  );
}

function LanguageLinks({ language, path }: PageInLanguages) {
  const words = useStudioWords();
  return (
    <nav aria-label={words.language} className="studio-choices">
      <p aria-hidden="true" className="studio-label">
        {words.language}
      </p>
      {languages.map(({ code, label }) => (
        <RouterLink
          aria-current={code === language ? "true" : undefined}
          className="studio-choice"
          href={pathIn(code, path)}
          hrefLang={code}
          key={code}
          lang={code}
          // The link leads there by itself. This keeps the choice, for every
          // app.
          onClick={() => {
            document.cookie = languageCookie(code, window.location);
          }}
        >
          {label}
        </RouterLink>
      ))}
    </nav>
  );
}
