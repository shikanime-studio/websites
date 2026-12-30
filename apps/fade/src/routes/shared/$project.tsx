import { createFileRoute } from "@tanstack/react-router";
import { SharedProjectPage } from "../../components/sharing/SharedProjectPage";

export const Route = createFileRoute("/shared/$project")({
  component: Shared,
});

function Shared() {
  return <SharedProjectPage project={Route.useParams().project} />;
}
