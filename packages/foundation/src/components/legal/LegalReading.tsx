import type { LegalPage } from "@shikanime-studio/design/legal";
import type { MouseEvent } from "react";
import type { OpenLegalPage } from "../../legal/legal-texts";
import { StudioReading } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { formattingTag } from "@shikanime-studio/design/i18n/languages";
import { legalPages } from "@shikanime-studio/design/legal";
import { useNavigate } from "@tanstack/react-router";
import { isPlain } from "../../guide/press";

/** One of the legal pages, with the way to the others beside its text. */
export function LegalReading({
  page,
  language,
  text: { title, summary, updated, html, headings },
  pathOf,
}: OpenLegalPage & {
  /** Where each page is in this app. */
  pathOf: (page: LegalPage) => string;
}) {
  const words = useStudioWords();
  const navigate = useNavigate();
  const date = new Intl.DateTimeFormat(formattingTag[language], {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(updated));
  /** Opens another legal page without loading the app again. */
  const follow = (event: MouseEvent) => {
    const { target } = event;
    const link = target instanceof Element ? target.closest("a") : null;
    if (!link || !isPlain(event)) return;
    const { origin, pathname, hash } = new URL(link.href);
    const isLegal = legalPages.some((each) => pathOf(each) === pathname);
    if (origin !== window.location.origin || !isLegal) return;
    event.preventDefault();
    void navigate({ href: `${pathname}${hash}` });
  };
  return (
    <StudioReading
      current={pathOf(page)}
      groups={[
        {
          pages: legalPages.map((each) => ({
            href: pathOf(each),
            label: words[`legal.${each}`],
          })),
        },
      ]}
      label={words.legal}
      parts={headings}
    >
      <header className="prose" lang={language}>
        <h1>{title}</h1>
        <p>{summary}</p>
        <p className="studio-label">
          <time dateTime={updated}>
            {words["legal.updated"].replace("{date}", date)}
          </time>
        </p>
      </header>
      {/* The links in it are what is pressed, by mouse and by keyboard. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */}
      <article
        className="prose"
        lang={language}
        onClick={follow}
        // Written by us, and made into HTML when the app is built.
        // eslint-disable-next-line react-dom/no-dangerously-set-innerhtml
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </StudioReading>
  );
}
