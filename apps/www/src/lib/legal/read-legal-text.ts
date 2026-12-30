import { Markdown } from "@shikanime-studio/markdown";
import { Effect, Schema } from "effect";
import { legalMarkdown } from "./legal-markdown";
import { LegalText } from "./legal-text";

/** Makes a page of a file in `src/content/legal`, while the site is built. */
export const readLegalText = Effect.fnUntraced(function* (
  file: string,
  source: string,
) {
  const front = yield* Markdown.frontOf(file, source);
  const { html, headings } = yield* Markdown.render(file, source, {
    mdast: [legalMarkdown],
  });
  return yield* Schema.decodeUnknownEffect(LegalText)({
    ...(typeof front === "object" ? front : {}),
    html,
    headings,
  }).pipe(Effect.mapError((cause) => new Markdown.Unreadable({ file, cause })));
});
