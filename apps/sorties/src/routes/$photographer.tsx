import { useKeep } from "@shikanime-studio/foundation/use-keep";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { SortiePath } from "../components/navigation/SortiePath";
import { PhotographerHeader } from "../components/photographer/PhotographerHeader";
import { PhotographerLinks } from "../components/photographer/PhotographerLinks";
import { PhotographerWork } from "../components/photographer/PhotographerWork";
import { getPublicProfile, profileCopy } from "../rpc/client";

export const Route = createFileRoute("/$photographer")({
  loader: async ({ params }: { params: { photographer: string } }) => {
    const profile = await getPublicProfile(params.photographer);
    if (!profile) {
      throw notFound();
    }
    return profile;
  },
  component: PhotographerProfilePage,
});

function PhotographerProfilePage() {
  const profile = Route.useLoaderData();
  const { photographer } = Route.useParams();
  useKeep(profileCopy(photographer), profile);
  return (
    <>
      <SortiePath current={profile.name} />
      <div className="studio-shell max-w-2xl py-10 md:py-14">
        <PhotographerHeader handle={photographer} profile={profile} />
        <PhotographerLinks links={profile.links} />
        <PhotographerWork past={profile.past} plans={profile.plans} />
      </div>
    </>
  );
}
