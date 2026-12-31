import type { WayTo } from "#legal/legal-markdown";
import { Markdown } from "@shikanime-studio/markdown";
import { Effect, Schema } from "effect";
import { legalMarkdown } from "#legal/legal-markdown";
import { LegalText } from "#legal/legal-text";

/** Makes a page of a file in `texts`, while an app is built. */
export const readLegalText = (wayTo: WayTo) =>
  Effect.fnUntraced(function* (file: string, source: string) {
    const front = yield* Markdown.frontOf(file, source);
    const { html, headings } = yield* Markdown.render(file, source, {
      mdast: [legalMarkdown(wayTo)],
    });
    return yield* Schema.decodeUnknownEffect(LegalText)({
      ...(typeof front === "object" ? front : {}),
      html,
      headings,
    }).pipe(
      Effect.mapError((cause) => new Markdown.Unreadable({ file, cause })),
    );
  });
