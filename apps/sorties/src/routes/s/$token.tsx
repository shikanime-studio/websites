import { useKeep } from "@shikanime-studio/foundation/use-keep";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { SharedSortiePage } from "../../components/shared-sortie/SharedSortiePage";
import { readPageSearch } from "../../lib/sortie/page-search";
import { getSharedSortie, sharedSortieCopy } from "../../rpc/client";

export const Route = createFileRoute("/s/$token")({
  validateSearch: readPageSearch,
  loader: async ({ params }) => {
    const sortie = await getSharedSortie(params.token);
    if (!sortie) {
      throw notFound();
    }
    return sortie;
  },
  head: ({ loaderData }) => ({
    meta: loaderData ? [{ title: `${loaderData.title} — Sorties` }] : [],
  }),
  component: RouteSharedSortie,
});

function RouteSharedSortie() {
  const read = Route.useLoaderData();
  useKeep(sharedSortieCopy(read.shareToken), read);
  return <SharedSortiePage sortie={read} />;
}
