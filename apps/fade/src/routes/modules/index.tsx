import { createFileRoute } from "@tanstack/react-router";
import { ModulesPage } from "../../components/plugins/ModulesPage";
import { modulesSearch } from "../../lib/address";

export const Route = createFileRoute("/modules/")({
  component: Modules,
  validateSearch: modulesSearch,
});

function Modules() {
  return <ModulesPage asked={Route.useSearch()} />;
}
