import { useAtomValue } from "@effect/atom-react";
import { PageShell, StudioContentLoading } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { createFileRoute } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { BinView } from "../components/bin/BinView";
import { CannotOpen } from "../components/navigation/CannotOpen";
import { useWords, wordIn } from "../i18n/messages";
import { binAtom } from "../lib/bin/bin-atoms";

export const Route = createFileRoute("/bin")({
  ssr: false,
  head: () => ({
    meta: [{ title: `${wordIn(currentLanguage(), "bin.title")} | Boites` }],
  }),
  component: BinPage,
});

function BinPage() {
  const t = useWords();
  return (
    <PageShell className="grow">
      {AsyncResult.match(useAtomValue(binAtom), {
        onInitial: () => <StudioContentLoading label={t("bin.opening")} />,
        onFailure: ({ cause }) => <CannotOpen address="/bin" cause={cause} />,
        onSuccess: ({ value }) => <BinView items={value} />,
      })}
    </PageShell>
  );
}
