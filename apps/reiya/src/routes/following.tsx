import type { FollowingTab } from "../lib/following";
import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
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
      <StudioPageHeader
        kicker="Your list"
        lede="The artists, characters and events you keep coming back to."
        title="Following"
      />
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
