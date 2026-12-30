import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useState } from "react";
import { useReported } from "../../hooks/useReported";
import { useWords } from "../../i18n/messages";
import { forgetGoogleAtom } from "../../lib/storage/places-atoms";

/** Says what no longer opens before a Google Drive is disconnected. */
export function DisconnectGoogle() {
  const t = useWords();
  const online = useOnlineOnly();
  const reported = useReported();
  const forget = useAtomSet(forgetGoogleAtom, { mode: "promiseExit" });
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  return (
    <>
      <Button
        label={t("storage.disconnect")}
        onClick={() => setIsOpen(true)}
        variant="secondary"
        {...online}
      />
      <AlertDialog
        actionLabel={t("storage.disconnect")}
        description={t("storage.disconnectBody")}
        isActionLoading={isBusy}
        isOpen={isOpen}
        onAction={async () => {
          setIsBusy(true);
          const isDone = await reported(forget());
          setIsBusy(false);
          if (isDone) setIsOpen(false);
        }}
        onOpenChange={setIsOpen}
        title={t("storage.disconnectTitle")}
      />
    </>
  );
}
