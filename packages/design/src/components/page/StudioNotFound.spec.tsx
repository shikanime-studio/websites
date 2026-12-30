import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import * as fc from "fast-check";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { languages } from "../../i18n/languages";
import { studioWords } from "../../i18n/studio-words";
import { StudioNotFound } from "./StudioNotFound";

const own = fc.stringMatching(/^\w[\w ]{0,30}$/);
const language = fc.constantFrom(...languages.map(({ code }) => code));

/** What the page reads as, without its markup. */
const textOf = (html: string) =>
  html.replaceAll("&#x27;", "'").replaceAll(/<[^>]*>/g, " ");

describe("the page that is not there", () => {
  it("says so in every language, and leads home", async () => {
    await fc.assert(
      fc.property(
        language,
        fc.option(own, { nil: undefined }),
        fc.option(own, { nil: undefined }),
        (code, title, body) => {
          const html = renderToStaticMarkup(
            <InternationalizationProvider locale={code} messages={{}}>
              <StudioNotFound
                {...(title === undefined ? {} : { title })}
                {...(body === undefined ? {} : { body })}
              />
            </InternationalizationProvider>,
          );
          const words = studioWords[code];
          expect(textOf(html)).toContain(title ?? words.notFound);
          expect(textOf(html)).toContain(body ?? words.notFoundBody);
          expect(textOf(html)).toContain(words.notFoundCode);
          expect(textOf(html)).toContain(words.notFoundHome);
          expect(html).toContain('href="/"');
        },
      ),
    );
  });
});
