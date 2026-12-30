import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { LegalPage } from "@shikanime-studio/design/legal";
import type { LegalText } from "../../lib/legal/legal-text";
import { StudioReading } from "@shikanime-studio/design";
import { formattingTag } from "@shikanime-studio/design/i18n/languages";
import { legalPages, legalPath } from "@shikanime-studio/design/legal";
import { useWords } from "../../i18n/messages";
import { SiteHeader } from "../navigation/SiteHeader";

/** One of the legal pages, with the way to the others beside its text. */
export function LegalArticle({
  page,
  language,
  text: { title, summary, updated, html, headings },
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
      <main className="studio-frame__page">
        <StudioReading
          current={legalPath(page, language)}
          groups={[
            {
              pages: legalPages.map((each) => ({
                href: legalPath(each, language),
                label: words[`legal.${each}`],
              })),
            },
          ]}
          label={words.legal}
          parts={headings}
        >
          <header className="prose legal-title">
            <h1>{title}</h1>
            <p>{summary}</p>
            <p className="studio-label">
              <time dateTime={updated}>
                {words["legal.updated"].replace("{date}", date)}
              </time>
            </p>
          </header>
          <article
            className="prose"
            // Written by us, and made into HTML when the site is built.
            // eslint-disable-next-line react-dom/no-dangerously-set-innerhtml
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </StudioReading>
      </main>
    </>
  );
}
