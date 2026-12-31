import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { ModulePage } from "../../components/plugins/ModulePage";
import { wordIn } from "../../i18n/messages";
import { modulesSearch } from "../../lib/address";

export const Route = createFileRoute("/modules/$module")({
  component: Module,
  validateSearch: modulesSearch,
  head: () => pageHead(wordIn(currentLanguage(), "plugins"), "Fade"),
});

function Module() {
  return <ModulePage asked={Route.useSearch()} id={Route.useParams().module} />;
}
