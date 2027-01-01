import { PageShell, StudioContentLoading } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { createFileRoute } from "@tanstack/react-router";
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
      <Loaded
        atom={binAtom}
        failed={({ cause }) => <CannotOpen address="/bin" cause={cause} />}
        waiting={<StudioContentLoading label={t("bin.opening")} />}
      >
        {(items) => <BinView items={items} />}
      </Loaded>
    </PageShell>
  );
}
