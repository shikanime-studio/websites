import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Market } from "../../lib/market/market-atoms";
import { Client } from "../../rpc/client";
import { NoteDialog } from "./NoteDialog";

/** Takes a module from everyone, with the reason that they read. */
export function StopModule({ module, name }: { module: string; name: string }) {
  const t = useWords();
  const stop = useAtomSet(Client.mutation("stopModule"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const [isOpen, setIsOpen] = useState(false);
  const label = t("market.stop", { name });
  return (
    <>
      <Button
        label={label}
        size="sm"
        variant="destructive"
        onClick={() => setIsOpen(true)}
      >
        {t("market.stopShort")}
      </Button>
      <NoteDialog
        {...{ isOpen }}
        isSending={isChanging}
        label={t("market.reason")}
        title={label}
        why={t("market.stopWhy")}
        onOpenChange={setIsOpen}
        onSend={(reason) =>
          change(() =>
            stop({ payload: { module, reason }, reactivityKeys: Market }),
          )
        }
      />
    </>
  );
}
