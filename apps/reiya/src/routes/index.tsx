import { useKeep } from "@shikanime-studio/app/use-keep";
import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "../components/home/HomePage";
import { getCategories, categories as kept } from "../rpc/client";

export const Route = createFileRoute("/")({
  loader: getCategories,
  component: RouteHome,
});

function RouteHome() {
  const rows = Route.useLoaderData();
  useKeep(kept, rows);
  return <HomePage categories={rows} />;
}
