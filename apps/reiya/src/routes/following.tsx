import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { Following as FollowingComponent } from "../components/Following";

export const Route = createFileRoute("/following")({
  component: FollowingPage,
});

function FollowingPage() {
  return (
    <PageShell>
      <StudioPageHeader
        kicker="Your list"
        lede="The artists, characters and events you keep coming back to."
        title="Following"
      />
      <FollowingComponent />
    </PageShell>
  );
}
