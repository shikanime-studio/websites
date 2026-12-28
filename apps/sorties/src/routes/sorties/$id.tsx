import { createFileRoute } from "@tanstack/react-router";
import { ShootPage } from "../../components/shoot/ShootPage";

export const Route = createFileRoute("/sorties/$id")({
  component: RouteShoot,
});

function RouteShoot() {
  return <ShootPage id={Route.useParams().id} />;
}
