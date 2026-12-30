import { createFileRoute } from "@tanstack/react-router";
import { ShootPage } from "../../components/shoot/ShootPage";
import { readPageSearch } from "../../lib/sortie/page-search";

export const Route = createFileRoute("/sorties/$id")({
  validateSearch: readPageSearch,
  component: RouteShoot,
});

function RouteShoot() {
  return <ShootPage id={Route.useParams().id} />;
}
