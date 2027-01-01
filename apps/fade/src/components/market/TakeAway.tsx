import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useAtomSet } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Market } from "../../lib/market/market-atoms";
import { Client } from "../../rpc/client";

interface TakeAwayProps {
  module: string;
  name: string;
  isDisabled: boolean;
}

/** Offers a module to nobody any more, once its author is sure. */
export function TakeAway({ module, name, isDisabled }: TakeAwayProps) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const leave = useAtomSet(Client.mutation("leaveMarket"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const [isAsking, setIsAsking] = useState(false);
  const label = t("market.takeAway", { name });
  return (
    <>
      <StudioIconButton
        icon={<Trash2 className="h-4 w-4" />}
        isDisabled={isDisabled}
        {...onlineOnly}
        label={label}
        size="sm"
        variant="ghost"
        onClick={() => setIsAsking(true)}
      />
      <AlertDialog
        actionLabel={label}
        description={t("market.takeAwayWhy")}
        isActionLoading={isChanging}
        isOpen={isAsking}
        onAction={async () => {
          await change(() =>
            leave({ payload: { module }, reactivityKeys: Market }),
          );
          setIsAsking(false);
        }}
        onOpenChange={setIsAsking}
        title={t("market.takeAwayTitle", { name })}
      />
    </>
  );
}
