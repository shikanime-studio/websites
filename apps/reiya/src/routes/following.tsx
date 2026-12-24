import { PageShell } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { Following as FollowingComponent } from "../components/Following";

export const Route = createFileRoute("/following")({
  component: FollowingPage,
});

function FollowingPage() {
  return (
    <PageShell>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-extrabold">Following</h1>
        <p className="text-secondary text-sm">
          The artists, characters and events you keep coming back to.
        </p>
      </div>
      <FollowingComponent />
    </PageShell>
  );
}
