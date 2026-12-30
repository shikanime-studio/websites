import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";
import { pathIn } from "@shikanime-studio/design/i18n/paths";
import { siteData } from "@shikanime-studio/design/search/linked-data";
import { publicPage } from "@shikanime-studio/foundation/public-page";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { FrontPage } from "../../components/pages/FrontPage";
import { messages } from "../../i18n/messages";
import { game, hakurei } from "../../lib/addresses";

export const Route = createFileRoute("/{-$language}/")({
  loader: ({ location, params }) => {
    if (!hakurei.has(location.pathname)) throw notFound();
    return { language: languageOf(params.language ?? "") ?? defaultLanguage };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { language } = loaderData;
    const { title, description } = messages[language];
    const { site } = hakurei;
    return publicPage({
      site,
      path: pathIn(language, "/"),
      name: game,
      title,
      description,
      language,
      data: [siteData({ site, name: game, description, language })],
    });
  },
  component: FrontPage,
});
