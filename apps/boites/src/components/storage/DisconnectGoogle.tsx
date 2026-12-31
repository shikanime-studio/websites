import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { wordsFor } from "../../lib/failures";
import { forgetGoogleAtom } from "../../lib/storage/places-atoms";

/** Says what no longer opens before a Google Drive is disconnected. */
export function DisconnectGoogle() {
  const t = useWords();
  const online = useOnlineOnly();
  const { change, isChanging } = useChange();
  const forget = useAtomSet(forgetGoogleAtom, { mode: "promiseExit" });
  const [isOpen, setIsOpen] = useState(false);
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
        isActionLoading={isChanging}
        isOpen={isOpen}
        onAction={async () => {
          if (await change(() => forget(), wordsFor(t))) setIsOpen(false);
        }}
        onOpenChange={setIsOpen}
        title={t("storage.disconnectTitle")}
      />
    </>
  );
}
