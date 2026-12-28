import type { FollowingTab } from "../lib/following";
import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { Following as FollowingComponent } from "../components/following/Following";
import { useWords } from "../i18n/messages";
import { isFollowingTab } from "../lib/following";

export const Route = createFileRoute("/following")({
  // What is wrong is named too: the router keeps whatever is left out.
  validateSearch: (search: {
    open?: unknown;
    tab?: unknown;
  }): { open?: string | undefined; tab?: FollowingTab | undefined } => ({
    open: typeof search.open === "string" ? search.open : undefined,
    tab: isFollowingTab(search.tab) ? search.tab : undefined,
  }),
  component: FollowingPage,
});

function FollowingPage() {
  const t = useWords();
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <PageShell>
      <StudioPageHeader
        kicker={t("following.kicker")}
        lede={t("following.lead")}
        title={t("nav.following")}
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
