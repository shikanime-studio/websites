import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { Overview } from "../../components/overview/Overview";
import { useWords, wordIn } from "../../i18n/messages";

export const Route = createFileRoute("/settings/")({
  // Theirs alone, and read with the cookies of the browser.
  ssr: "data-only",
  component: OverviewPage,
  head: () =>
    pageHead(wordIn(currentLanguage(), "profilesAndDetails"), "Accounts"),
});

function OverviewPage() {
  const t = useWords();
  return (
    <PageShell>
      <StudioPageHeader title={t("profilesAndDetails")} />
      <div className="flex max-w-3xl flex-col gap-6">
        <Suspense fallback={<StudioContentLoading />}>
          <Overview />
        </Suspense>
      </div>
    </PageShell>
  );
}
