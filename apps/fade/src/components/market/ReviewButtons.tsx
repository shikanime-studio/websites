import type { WaitingVersion } from "@shikanime-studio/fade-sdk/shared-module";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useState } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Market } from "../../lib/market/market-atoms";
import { Client } from "../../rpc/client";
import { NoteDialog } from "./NoteDialog";

const refusals = { NoLongerWaiting: "market.noLonger" } as const;

/** What an answer to a version does, and whether one is on its way. */
function useReview({ module, number }: WaitingVersion) {
  const mode = { mode: "promiseExit" } as const;
  const accept = useAtomSet(Client.mutation("acceptModule"), mode);
  const sendBack = useAtomSet(Client.mutation("returnModule"), mode);
  const { change, isChanging } = useChange();
  const version = { module, number };
  return {
    isChanging,
    accept: () =>
      change(
        () => accept({ payload: version, reactivityKeys: Market }),
        refusals,
      ),
    sendBack: (note: string) =>
      change(
        () =>
          sendBack({ payload: { ...version, note }, reactivityKeys: Market }),
        refusals,
      ),
  };
}

/** Lets everyone have the version that is on screen, or sends it back. */
export function ReviewButtons({ version }: { version: WaitingVersion }) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const { accept, sendBack, isChanging } = useReview(version);
  const [isWriting, setIsWriting] = useState(false);
  const { name } = version.words;
  const back = t("market.sendBack", { name });
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        isLoading={isChanging}
        label={t("market.accept", { name })}
        variant="primary"
        {...onlineOnly}
        onClick={() => void accept()}
      >
        {t("market.acceptShort")}
      </Button>
      <Button
        isDisabled={isChanging}
        label={back}
        variant="secondary"
        {...onlineOnly}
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
        onSend={sendBack}
      />
    </div>
  );
}
