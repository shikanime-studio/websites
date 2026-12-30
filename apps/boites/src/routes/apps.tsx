import { useAtomValue } from "@effect/atom-react";
import { PageShell, StudioContentLoading } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { createFileRoute } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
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
      {AsyncResult.match(useAtomValue(appsAtom), {
        onInitial: () => <StudioContentLoading label={t("apps.opening")} />,
        onFailure: ({ cause }) => <CannotOpen address="/apps" cause={cause} />,
        onSuccess: ({ value }) => <AppsView apps={value} />,
      })}
    </PageShell>
  );
}
