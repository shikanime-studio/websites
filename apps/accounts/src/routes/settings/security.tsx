import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { createFileRoute } from "@tanstack/react-router";
import { AuthorizedApps } from "../../components/security/AuthorizedApps";
import { Devices } from "../../components/security/Devices";
import { SignInMethods } from "../../components/security/SignInMethods";
import { useWords, wordIn } from "../../i18n/messages";
import {
  accountsAtom,
  authorizedClientsAtom,
  sessionsAtom,
} from "../../lib/atoms";

export const Route = createFileRoute("/settings/security")({
  // Theirs alone, and read with the cookies of the browser.
  ssr: "data-only",
  component: SecuritySettingsPage,
  head: () => pageHead(wordIn(currentLanguage(), "security"), "Accounts"),
});

function SecuritySettingsPage() {
  const t = useWords();
  return (
    <PageShell>
      <StudioPageHeader title={t("security")} />
      <div className="flex max-w-3xl flex-col gap-6">
        <Part
          reads={[sessionsAtom, authorizedClientsAtom, accountsAtom]}
          waiting={<StudioContentLoading />}
        >
          <Devices />
          <AuthorizedApps />
          <SignInMethods />
        </Part>
      </div>
    </PageShell>
  );
}
