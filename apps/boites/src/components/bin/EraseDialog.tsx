import type { BinItem } from "../../lib/bin/bin-atoms";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useAtomSet } from "@effect/atom-react";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useWords } from "../../i18n/messages";
import { eraseAtom } from "../../lib/bin/bin-atoms";
import { wordsFor } from "../../lib/failures";

/** Asks before one thing, or all of the bin, is erased for good. */
export function EraseDialog({
  what,
  onDone,
}: {
  what: BinItem | "all" | null;
  onDone: () => void;
}) {
  const t = useWords();
  const erase = useAtomSet(eraseAtom, { mode: "promiseExit" });
  const { change, isChanging } = useChange();
  const entry = what === "all" ? undefined : what?.entry;
  const words = entry
    ? {
        actionLabel: t("bin.eraseKey"),
        title: t("bin.eraseTitle", { name: entry.name }),
        description: t("bin.eraseBody"),
      }
    : {
        actionLabel: t("bin.empty"),
        title: t("bin.emptyTitle"),
        description: t("bin.emptyBody"),
      };
  return (
    <AlertDialog
      {...words}
      isActionLoading={isChanging}
      isOpen={what !== null}
      onAction={async () => {
        await change(() => erase(entry?.id), wordsFor(t));
        onDone();
      }}
      onOpenChange={(isOpen) => (isOpen ? null : onDone())}
    />
  );
}
