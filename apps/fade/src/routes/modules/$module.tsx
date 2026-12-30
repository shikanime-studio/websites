import { createFileRoute } from "@tanstack/react-router";
import { ModulePage } from "../../components/plugins/ModulePage";
import { modulesSearch } from "../../lib/address";

export const Route = createFileRoute("/modules/$module")({
  component: Module,
  validateSearch: modulesSearch,
});

function Module() {
  return <ModulePage asked={Route.useSearch()} id={Route.useParams().module} />;
}
