import type { FollowingTab } from "../lib/following";
import { PageShell } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { Following as FollowingComponent } from "../components/Following";
import { isFollowingTab } from "../lib/following";

export const Route = createFileRoute("/following")({
  validateSearch: (
    search: { open?: unknown; tab?: unknown },
  ): { open?: string; tab?: FollowingTab } => ({
    ...(typeof search.open === "string" ? { open: search.open } : {}),
    ...(isFollowingTab(search.tab)
      ? { tab: search.tab }
      : {}),
  }),
  component: FollowingPage,
});

function FollowingPage() {
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <PageShell>
      <div className="flex flex-col gap-1">
        <h1 className="studio-heading">Following</h1>
        <p className="text-secondary text-sm">
          The artists, characters and events you keep coming back to.
        </p>
      </div>
      <FollowingComponent
        onTab={(next) => {
          void navigate({
            search: { tab: next },
            replace: true,
            resetScroll: false,
          });
        }}
        tab={tab}
      />
    </PageShell>
  );
}
