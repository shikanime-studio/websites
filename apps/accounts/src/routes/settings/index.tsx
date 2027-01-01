import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { createFileRoute } from "@tanstack/react-router";
import { Overview } from "../../components/overview/Overview";
import { useWords, wordIn } from "../../i18n/messages";
import { session as studio } from "../../lib/auth-client";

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
        <Part reads={[studio.sessionAtom]} waiting={<StudioContentLoading />}>
          <Overview />
        </Part>
      </div>
    </PageShell>
  );
}
