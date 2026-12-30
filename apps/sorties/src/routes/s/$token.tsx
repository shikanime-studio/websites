import type { PageSearch } from "../../lib/sortie/page-search";
import { useKeep } from "@shikanime-studio/foundation/use-keep";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { SharedSortiePage } from "../../components/shared-sortie/SharedSortiePage";
import { isInviteToken } from "../../lib/cast";
import { statusWith } from "../../lib/changes";
import { useChanges } from "../../lib/outbox";
import { readPageSearch } from "../../lib/sortie/page-search";
import { getSharedSortie, sharedSortieCopy } from "../../rpc/client";

export const Route = createFileRoute("/s/$token")({
  validateSearch: (search: {
    invite?: unknown;
    open?: unknown;
    week?: unknown;
  }): PageSearch & { invite?: string } => {
    const invite =
      typeof search.invite === "string" ? search.invite.trim() : "";
    return {
      ...readPageSearch(search),
      ...(isInviteToken(invite) ? { invite } : {}),
    };
  },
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
  const { invite } = Route.useSearch();
  const changes = useChanges();
  useKeep(sharedSortieCopy(read.shareToken), read);
  return (
    <SharedSortiePage
      invite={invite}
      sortie={{ ...read, status: statusWith(read, changes) }}
    />
  );
}
