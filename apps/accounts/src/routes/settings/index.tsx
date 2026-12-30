import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { Overview } from "../../components/overview/Overview";
import { useWords } from "../../i18n/messages";

export const Route = createFileRoute("/settings/")({
  // Theirs alone, and read with the cookies of the browser.
  ssr: "data-only",
  component: OverviewPage,
});

function OverviewPage() {
  const t = useWords();
  return (
    <PageShell>
      <StudioPageHeader
        lede={t("overview.lead")}
        title={t("profilesAndDetails")}
      />
      <div className="flex max-w-3xl flex-col gap-6">
        <Suspense fallback={<StudioContentLoading />}>
          <Overview />
        </Suspense>
      </div>
    </PageShell>
  );
}
