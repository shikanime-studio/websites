import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Market } from "../../lib/market/market-atoms";
import { Client } from "../../rpc/client";
import { Needing } from "../attention/Needing";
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
  const toast = useToast();
  const report = useAtomSet(Client.mutation("reportModule"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  const [isOpen, setIsOpen] = useState(false);
  const label = t("market.report", { name });
  return (
    <>
      <Needing
        of={["signIn", "connection"]}
        say={{ signIn: { what: t("market.reportSignIn") } }}
      >
        {(off) => (
          <Button
            {...off}
            label={label}
            size="sm"
            variant="ghost"
            onClick={() => setIsOpen(true)}
          />
        )}
      </Needing>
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
