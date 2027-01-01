import { PageShell, StudioContentLoading } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { createFileRoute } from "@tanstack/react-router";
import { AppsView } from "../components/apps/AppsView";
import { CannotOpen } from "../components/navigation/CannotOpen";
import { useWords, wordIn } from "../i18n/messages";
import { appsAtom } from "../lib/apps/apps-atom";

export const Route = createFileRoute("/apps")({
  ssr: false,
  head: () => ({
    meta: [{ title: `${wordIn(currentLanguage(), "apps.title")} | Boites` }],
  }),
  component: AppsPage,
});

function AppsPage() {
  const t = useWords();
  return (
    <PageShell className="grow">
      <Loaded
        atom={appsAtom}
        failed={({ cause }) => <CannotOpen address="/apps" cause={cause} />}
        waiting={<StudioContentLoading label={t("apps.opening")} />}
      >
        {(apps) => <AppsView apps={apps} />}
      </Loaded>
    </PageShell>
  );
}
