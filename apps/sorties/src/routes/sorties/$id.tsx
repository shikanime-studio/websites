import { createFileRoute } from "@tanstack/react-router";
import { OldAddress } from "../../components/pages/OldAddress";

/** Where people ran a sortie once. News and other apps still link to it. */
export const Route = createFileRoute("/sorties/$id")({
  component: RouteOldAddress,
});

function RouteOldAddress() {
  return <OldAddress id={Route.useParams().id} />;
}
