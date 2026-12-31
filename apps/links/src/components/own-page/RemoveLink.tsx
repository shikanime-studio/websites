import type { PageLinkType } from "@shikanime-studio/links-sdk/contract";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useAtomSet } from "@effect/atom-react";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useRefusal } from "../../hooks/useRefusal";
import { useWords } from "../../i18n/messages";
import { PageKeys, removeLinkAtom } from "../../rpc/client";

/** Asks before a link leaves the page. */
export function RemoveLink({
  link,
  onDone,
}: {
  link: PageLinkType | null;
  onDone: () => void;
}) {
  const t = useWords();
  const refusal = useRefusal();
  const { change, isChanging } = useChange();
  const remove = useAtomSet(removeLinkAtom, { mode: "promiseExit" });
  return (
    <AlertDialog
      actionLabel={t("link.menuRemove")}
      description={t("link.removeBody")}
      isActionLoading={isChanging}
      isOpen={link !== null}
      onAction={async () => {
        if (!link) return;
        await change(
          () => remove({ payload: { id: link.id }, reactivityKeys: PageKeys }),
          refusal,
        );
        onDone();
      }}
      onOpenChange={(isOpen) => (isOpen ? null : onDone())}
      title={t("link.removeTitle", { name: link?.name ?? "" })}
    />
  );
}
