import { currentLanguage } from "@shikanime-studio/design/i18n";
import { studioWords } from "@shikanime-studio/design/i18n/studio-words";
import { publicHome } from "@shikanime-studio/foundation/public-page";
import { useKeep } from "@shikanime-studio/foundation/use-keep";
import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "../components/home/HomePage";
import { wordIn } from "../i18n/messages";
import { SITE } from "../lib/config";
import { getCategories, categories as kept } from "../rpc/client";

const APP_NAME = "Reiya";

export const Route = createFileRoute("/")({
  loader: getCategories,
  head: () => {
    const language = currentLanguage();
    return publicHome({
      site: SITE,
      name: APP_NAME,
      title: `${APP_NAME} — ${studioWords[language]["purpose.Reiya"]}`,
      description: wordIn(language, "home.lead"),
      language,
    });
  },
  component: RouteHome,
});

function RouteHome() {
  const rows = Route.useLoaderData();
  useKeep(kept, rows);
  return <HomePage categories={rows} />;
}
