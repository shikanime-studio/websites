import { useKeep } from "@shikanime-studio/app/use-keep";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { SharedSortiePage } from "../../components/shared-sortie/SharedSortiePage";
import { isInviteToken } from "../../lib/cast";
import { statusWith } from "../../lib/changes";
import { useChanges } from "../../lib/outbox";
import { getSharedSortie, sharedSortieCopy } from "../../rpc/client";

export const Route = createFileRoute("/s/$token")({
  validateSearch: (search: { invite?: unknown }): { invite?: string } => {
    const invite =
      typeof search.invite === "string" ? search.invite.trim() : "";
    return isInviteToken(invite) ? { invite } : {};
  },
  loader: async ({ params }) => {
    const sortie = await getSharedSortie(params.token);
    if (!sortie) {
      throw notFound();
    }
    return sortie;
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.title} — Sorties` },
          // The link is the key. A search engine must not hand it out.
          { name: "robots", content: "noindex" },
        ]
      : [],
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
