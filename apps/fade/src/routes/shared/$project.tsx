import { createFileRoute } from "@tanstack/react-router";
import { SharedProjectPage } from "../../components/sharing/SharedProjectPage";
import { sharedSearch } from "../../lib/address";

export const Route = createFileRoute("/shared/$project")({
  component: Shared,
  validateSearch: sharedSearch,
});

function Shared() {
  const { project } = Route.useParams();
  const { folder } = Route.useSearch();
  return <SharedProjectPage folder={folder} project={project} />;
}
