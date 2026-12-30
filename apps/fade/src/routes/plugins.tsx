import { createFileRoute } from "@tanstack/react-router";
import { PluginsPage } from "../components/plugins/PluginsPage";
import { pluginsSearch } from "../lib/address";

export const Route = createFileRoute("/plugins")({
  component: Plugins,
  validateSearch: pluginsSearch,
});

function Plugins() {
  const { workspace, show, plugin } = Route.useSearch();
  return (
    <PluginsPage
      plugin={plugin}
      show={show ?? "installed"}
      workspace={workspace}
    />
  );
}
