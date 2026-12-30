import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { LegalPage } from "@shikanime-studio/design/legal";
import type { LegalText } from "../../lib/legal/legal-text";
import { formattingTag } from "@shikanime-studio/design/i18n/languages";
import { legalPages, legalPath } from "@shikanime-studio/design/legal";
import { RouterLink } from "@shikanime-studio/design/router";
import { useWords } from "../../i18n/messages";
import { SiteHeader } from "../navigation/SiteHeader";

/** One of the legal pages, with the way to the others over its text. */
export function LegalArticle({
  page,
  language,
  text: { title, summary, updated, html },
}: {
  page: LegalPage;
  language: Language;
  text: typeof LegalText.Type;
}) {
  const words = useWords();
  const date = new Intl.DateTimeFormat(formattingTag[language], {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(updated));
  return (
    <>
      <SiteHeader language={language} />
      <main className="studio-page">
        <div className="studio-shell">
          <header className="studio-page__header">
            <h1 className="studio-title">{title}</h1>
            <p className="studio-page__lede">{summary}</p>
            <p className="studio-label">
              <time dateTime={updated}>
                {words["legal.updated"].replace("{date}", date)}
              </time>
            </p>
          </header>
          <nav aria-label={words.legal} className="legal-pages">
            {legalPages.map((each) => (
              <RouterLink
                aria-current={each === page ? "page" : undefined}
                className="studio-nav-link"
                href={legalPath(each, language)}
                key={each}
              >
                {words[`legal.${each}`]}
              </RouterLink>
            ))}
          </nav>
          <article
            className="legal"
            // Written by us, and made into HTML when the site is built.
            // eslint-disable-next-line react-dom/no-dangerously-set-innerhtml
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </div>
      </main>
    </>
  );
}
