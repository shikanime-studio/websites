import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { ModulesPage } from "../../components/plugins/ModulesPage";
import { wordIn } from "../../i18n/messages";
import { modulesSearch } from "../../lib/address";

export const Route = createFileRoute("/modules/")({
  component: Modules,
  validateSearch: modulesSearch,
  head: () => pageHead(wordIn(currentLanguage(), "plugins"), "Fade"),
});

function Modules() {
  return <ModulesPage asked={Route.useSearch()} />;
}
