import { languageOf } from "@shikanime-studio/design/i18n/languages";
import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

/**
 * Pages had an address in each language, such as `/fr/shikanime`, and people
 * may still have one. The language now comes from the settings.
 */
export const Route = createFileRoute("/$language/$handle")({
  beforeLoad: ({ params: { language, handle } }) => {
    if (languageOf(language) === undefined) throw notFound();
    throw redirect({ to: "/$handle", params: { handle }, statusCode: 301 });
  },
});
