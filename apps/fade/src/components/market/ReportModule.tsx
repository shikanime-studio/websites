import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useState } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Market } from "../../lib/market/market-atoms";
import { Client } from "../../rpc/client";
import { NoteDialog } from "./NoteDialog";

/** Tells the studio what is wrong with a module, for who is signed in. */
export function ReportModule({
  module,
  name,
}: {
  module: string;
  name: string;
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const toast = useToast();
  const user = useStudioUser();
  const report = useAtomSet(Client.mutation("reportModule"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const [isOpen, setIsOpen] = useState(false);
  const label = t("market.report", { name });
  return (
    <>
      <Button
        isDisabled={!user}
        label={label}
        size="sm"
        variant="ghost"
        {...(!user && { tooltip: t("market.reportSignIn") })}
        {...onlineOnly}
        onClick={() => setIsOpen(true)}
      />
      <NoteDialog
        {...{ isOpen }}
        isSending={isChanging}
        label={t("market.whatIsWrong")}
        title={label}
        why={t("market.reportWhy")}
        onOpenChange={setIsOpen}
        onSend={async (reason) => {
          const isDone = await change(() =>
            report({ payload: { module, reason }, reactivityKeys: Market }),
          );
          if (isDone) toast({ body: t("market.reported") });
          return isDone;
        }}
      />
    </>
  );
}
