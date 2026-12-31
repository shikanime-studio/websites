import type { Shown } from "../../lib/files/folder";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useAtomSet } from "@effect/atom-react";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useWords } from "../../i18n/messages";
import { wordsFor } from "../../lib/failures";
import { removeAtom } from "../../lib/files/files-atoms";

/** Asks before something goes that no bin will have. */
export function DiscardEntry({
  entry,
  onDone,
}: {
  entry: Shown | null;
  onDone: () => void;
}) {
  const t = useWords();
  const remove = useAtomSet(removeAtom, { mode: "promiseExit" });
  const { change, isChanging } = useChange();
  return (
    <AlertDialog
      actionLabel={t("files.discard")}
      description={t("files.discardBody")}
      isActionLoading={isChanging}
      isOpen={entry !== null}
      onAction={async () => {
        if (!entry) return;
        await change(() => remove(entry.id), wordsFor(t));
        onDone();
      }}
      onOpenChange={(isOpen) => (isOpen ? null : onDone())}
      title={t("files.discardTitle", { name: entry?.name ?? "" })}
    />
  );
}
