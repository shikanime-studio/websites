import type { Secret } from "../../components/apps/AppSecret";
import { useAtomRefresh } from "@effect/atom-react";
import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppList } from "../../components/apps/AppList";
import { AppSecret } from "../../components/apps/AppSecret";
import { RegisterApp } from "../../components/apps/RegisterApp";
import { ClosedPage } from "../../components/pages/ClosedPage";
import { useRole } from "../../hooks/useRole";
import { useWords, wordIn } from "../../i18n/messages";
import { appsAtom } from "../../lib/atoms";
import { may } from "../../lib/roles";

export const Route = createFileRoute("/settings/apps")({
  // Read with the cookies of the browser.
  ssr: "data-only",
  component: AppsPage,
  head: () => pageHead(wordIn(currentLanguage(), "apps.title"), "Accounts"),
});

function AppsPage() {
  return may(useRole(), "app", "list") ? <Apps /> : <ClosedPage />;
}

function Apps() {
  const t = useWords();
  const refresh = useAtomRefresh(appsAtom);
  const [secret, setSecret] = useState<Secret | null>(null);

  const showSecret = (made: Secret) => {
    setSecret(made);
    refresh();
  };

  return (
    <PageShell>
      <StudioPageHeader title={t("apps.title")} />
      <div className="flex max-w-3xl flex-col gap-6">
        {secret ? (
          <AppSecret secret={secret} onDone={() => setSecret(null)} />
        ) : null}
        <AppList onSecret={showSecret} />
        <RegisterApp onRegistered={showSecret} />
      </div>
    </PageShell>
  );
}
