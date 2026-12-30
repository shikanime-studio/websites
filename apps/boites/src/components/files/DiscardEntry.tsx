import type { Shown } from "../../lib/files/folder";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useReported } from "../../hooks/useReported";
import { useWords } from "../../i18n/messages";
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
  const reported = useReported();
  const [isRemoving, setIsRemoving] = useState(false);
  return (
    <AlertDialog
      actionLabel={t("files.discard")}
      description={t("files.discardBody")}
      isActionLoading={isRemoving}
      isOpen={entry !== null}
      onAction={async () => {
        if (!entry) return;
        setIsRemoving(true);
        await reported(remove(entry.id));
        setIsRemoving(false);
        onDone();
      }}
      onOpenChange={(isOpen) => (isOpen ? null : onDone())}
      title={t("files.discardTitle", { name: entry?.name ?? "" })}
    />
  );
}
