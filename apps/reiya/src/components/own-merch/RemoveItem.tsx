import type { OwnItemType } from "@shikanime-studio/reiya-sdk/own-merch";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useAtomSet } from "@effect/atom-react";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useMerchRefusal } from "../../hooks/useMerchRefusal";
import { useWords } from "../../i18n/messages";
import { OwnMerchKeys, removeItemAtom } from "../../rpc/client";

/** Makes sure before a piece and its pictures are erased. */
export function RemoveItem({
  item,
  onDone,
}: {
  item: OwnItemType | null;
  onDone: () => void;
}) {
  const t = useWords();
  const refusal = useMerchRefusal();
  const { change, isChanging } = useChange();
  const remove = useAtomSet(removeItemAtom, { mode: "promiseExit" });
  return (
    <AlertDialog
      actionLabel={t("own.removeAction")}
      description={t("own.removeBody")}
      isActionLoading={isChanging}
      isOpen={item !== null}
      onAction={async () => {
        if (!item) return;
        await change(
          () =>
            remove({ payload: { id: item.id }, reactivityKeys: OwnMerchKeys }),
          refusal,
        );
        onDone();
      }}
      onOpenChange={(isOpen) => (isOpen ? null : onDone())}
      title={t("own.remove", { name: item?.name ?? "" })}
    />
  );
}
