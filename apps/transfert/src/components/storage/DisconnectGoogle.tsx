import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useReported } from "../../hooks/drive/useReported";
import { useWords } from "../../i18n/messages";
import { forgetGoogleAtom } from "../../lib/storage/storage-atoms";

/** Says what no longer opens before a Google Drive is disconnected. */
export function DisconnectGoogle() {
  const t = useWords();
  const forget = useAtomSet(forgetGoogleAtom, { mode: "promiseExit" });
  const reported = useReported();
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  return (
    <>
      <Button
        label={t("storage.disconnect")}
        onClick={() => setIsOpen(true)}
        variant="secondary"
      />
      <AlertDialog
        actionLabel={t("storage.disconnect")}
        description={t("storage.disconnectBody")}
        isActionLoading={isBusy}
        isOpen={isOpen}
        onAction={async () => {
          setIsBusy(true);
          await reported(forget());
          setIsBusy(false);
          setIsOpen(false);
        }}
        onOpenChange={setIsOpen}
        title={t("storage.disconnectTitle")}
      />
    </>
  );
}
