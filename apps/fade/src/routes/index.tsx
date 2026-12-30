import { currentLanguage } from "@shikanime-studio/design/i18n";
import { studioWords } from "@shikanime-studio/design/i18n/studio-words";
import { publicHome } from "@shikanime-studio/foundation/public-page";
import { createFileRoute } from "@tanstack/react-router";
import { ProjectsPage } from "../components/projects/ProjectsPage";
import { wordIn } from "../i18n/messages";
import { projectsSearch } from "../lib/address";
import { SITE } from "../lib/config";

const APP_NAME = "Fade";

export const Route = createFileRoute("/")({
  component: ProjectsPage,
  validateSearch: projectsSearch,
  head: () => {
    const language = currentLanguage();
    return publicHome({
      site: SITE,
      name: APP_NAME,
      title: `${APP_NAME} — ${studioWords[language]["purpose.Fade"]}`,
      description: wordIn(language, "app.description"),
      language,
    });
  },
});
