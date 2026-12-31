import { studioSite } from "@shikanime-studio/design/apps";
import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";
import { legalPath } from "@shikanime-studio/design/legal";
import { findLegalPage } from "@shikanime-studio/foundation/legal";
import { publicPage } from "@shikanime-studio/foundation/public-page";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { LegalArticle } from "../../../components/legal/LegalArticle";
import { studio } from "../../../lib/addresses";

export const Route = createFileRoute("/{-$language}/legal/$page")({
  loader: async ({ location, params }) => {
    const language = languageOf(params.language ?? "") ?? defaultLanguage;
    const found = await findLegalPage(params.page, language);
    if (!found || !studio.has(location.pathname)) throw notFound();
    return found;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { page, language, text } = loaderData;
    return publicPage({
      site: studio.site,
      path: legalPath(page, language),
      name: studioSite.name,
      title: `${text.title} • ${studioSite.name}`,
      description: text.summary,
      language,
    });
  },
  component: LegalRoute,
});

function LegalRoute() {
  return <LegalArticle {...Route.useLoaderData()} />;
}
