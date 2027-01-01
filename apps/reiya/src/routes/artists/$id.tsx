import { currentLanguage } from "@shikanime-studio/design/i18n";
import { publicPage } from "@shikanime-studio/foundation/public-page";
import { useKeep } from "@shikanime-studio/foundation/use-keep";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { ArtistPage } from "../../components/artist/ArtistPage";
import { wordIn } from "../../i18n/messages";
import { SITE } from "../../lib/config";
import { artistCopy, getArtist } from "../../rpc/client";

export const Route = createFileRoute("/artists/$id")({
  loader: async ({ params }) => {
    const artist = await getArtist(params.id);
    if (artist === null) throw notFound();
    return artist;
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return {};
    const language = currentLanguage();
    return publicPage({
      ...{ site: SITE, name: "Reiya", language, path: `/artists/${params.id}` },
      title: `${loaderData.name} — Reiya`,
      description: loaderData.description ?? wordIn(language, "home.lead"),
    });
  },
  component: RouteArtist,
});

function RouteArtist() {
  const artist = Route.useLoaderData();
  useKeep(artistCopy(artist.id), artist);
  return <ArtistPage artist={artist} />;
}
