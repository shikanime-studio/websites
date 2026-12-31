import type { LegalPage } from "@shikanime-studio/design/legal";
import type { MouseEvent } from "react";
import type { OpenLegalPage } from "../../legal/legal-texts";
import { StudioReading } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { formattingTag } from "@shikanime-studio/design/i18n/languages";
import { legalPages } from "@shikanime-studio/design/legal";
import { useNavigate } from "@tanstack/react-router";
import { pressedLink } from "../../guide/press";

/** Where each page is in this app. */
type PathOf = (page: LegalPage) => string;

/** Opens another legal page without loading the app again. */
function useLegalLinks(pathOf: PathOf) {
  const navigate = useNavigate();
  return (event: MouseEvent) => {
    const link = pressedLink(event);
    if (!link) return;
    const { origin, pathname, hash } = new URL(link.href);
    const isLegal = legalPages.some((each) => pathOf(each) === pathname);
    if (origin !== window.location.origin || !isLegal) return;
    event.preventDefault();
    void navigate({ href: `${pathname}${hash}` });
  };
}

function LegalHeader({
  language,
  text: { title, summary, updated },
}: Pick<OpenLegalPage, "language" | "text">) {
  const words = useStudioWords();
  const date = new Intl.DateTimeFormat(formattingTag[language], {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(updated));
  return (
    <header className="prose" lang={language}>
      <h1>{title}</h1>
      <p>{summary}</p>
      <p className="studio-label">
        <time dateTime={updated}>
          {words["legal.updated"].replace("{date}", date)}
        </time>
      </p>
    </header>
  );
}

/** One of the legal pages, with the way to the others beside its text. */
export function LegalReading({
  page,
  language,
  text,
  pathOf,
}: OpenLegalPage & { pathOf: PathOf }) {
  const words = useStudioWords();
  const follow = useLegalLinks(pathOf);
  const pages = legalPages.map((each) => ({
    href: pathOf(each),
    label: words[`legal.${each}`],
  }));
  return (
    <StudioReading
      current={pathOf(page)}
      groups={[{ pages }]}
      label={words.legal}
      parts={text.headings}
    >
      <LegalHeader language={language} text={text} />
      {/* The links in it are what is pressed, by mouse and by keyboard. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
      <article
        className="prose"
        lang={language}
        onClick={follow}
        // Written by us, and made into HTML when the app is built.
        // eslint-disable-next-line react-dom/no-dangerously-set-innerhtml
        dangerouslySetInnerHTML={{ __html: text.html }}
      />
    </StudioReading>
  );
}
