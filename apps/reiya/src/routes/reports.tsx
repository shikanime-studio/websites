import {
  PageShell,
  StudioBlockLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { SignedIn } from "@shikanime-studio/foundation/auth/client";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { ReportsPage } from "../components/reports/ReportsPage";
import { useWords, wordIn } from "../i18n/messages";

export const Route = createFileRoute("/reports")({
  head: () => pageHead(wordIn(currentLanguage(), "report.list"), "Reiya"),
  component: Reports,
});

function Reports() {
  const t = useWords();
  return (
    <PageShell>
      <StudioPageHeader title={t("report.list")} />
      <SignedIn
        waiting={<StudioBlockLoading height={240} />}
        why={t("report.adminsOnly")}
      >
        {() => <ReportsPage />}
      </SignedIn>
    </PageShell>
  );
}
