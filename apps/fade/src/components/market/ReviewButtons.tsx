import type { WaitingVersion } from "@shikanime-studio/fade-sdk/shared-module";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Market } from "../../lib/market/market-atoms";
import { Client } from "../../rpc/client";
import { NoteDialog } from "./NoteDialog";

const refusals = { NoLongerWaiting: "market.noLonger" } as const;

/** Lets everyone have the version that is on screen, or sends it back. */
export function ReviewButtons({
  version: { module, number, words },
}: {
  version: WaitingVersion;
}) {
  const t = useWords();
  const accept = useAtomSet(Client.mutation("acceptModule"), {
    mode: "promiseExit",
  });
  const sendBack = useAtomSet(Client.mutation("returnModule"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const [isWriting, setIsWriting] = useState(false);
  const { name } = words;
  const back = t("market.sendBack", { name });
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        isLoading={isChanging}
        label={t("market.accept", { name })}
        variant="primary"
        onClick={() =>
          void change(
            () =>
              accept({ payload: { module, number }, reactivityKeys: Market }),
            refusals,
          )
        }
      >
        {t("market.acceptShort")}
      </Button>
      <Button
        isDisabled={isChanging}
        label={back}
        variant="secondary"
        onClick={() => setIsWriting(true)}
      >
        {t("market.sendBackShort")}
      </Button>
      <NoteDialog
        isOpen={isWriting}
        isSending={isChanging}
        label={t("market.note")}
        title={back}
        why={t("market.sendBackWhy")}
        onOpenChange={setIsWriting}
        onSend={(note) =>
          change(
            () =>
              sendBack({
                payload: { module, number, note },
                reactivityKeys: Market,
              }),
            refusals,
          )
        }
      />
    </div>
  );
}
