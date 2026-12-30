import { Button } from "@astryxdesign/core/Button";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { SendWindow } from "@shikanime-studio/foundation/sending/window";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { exportProgressAtom } from "../../lib/export/export-atoms";
import { filesToSendAtom } from "../../lib/export/send-link";
import { openPlaceAtom } from "../../lib/ui-atoms";

const APP_NAME = "Fade";

/** Sends the photos to anyone, with a link of Transfert. */
export function SendLink({
  describedBy,
  isReady,
}: {
  describedBy: string | undefined;
  isReady: boolean;
}) {
  const t = useWords();
  const [isOpen, setIsOpen] = useState(false);
  const isBusy = useAtomValue(exportProgressAtom) !== null;
  const place = useAtomValue(openPlaceAtom);
  const [result, choose] = useAtom(filesToSendAtom);
  const files = getOrElse(result, () => []);
  return (
    <>
      <Button
        aria-describedby={describedBy}
        isDisabled={!isReady || isBusy}
        label={t("export.link")}
        onClick={() => {
          choose();
          setIsOpen(true);
        }}
        variant="secondary"
      />
      <SendWindow
        app={APP_NAME}
        files={files}
        isOpen={isOpen && files.length > 0}
        onClose={() => setIsOpen(false)}
        title={place?.name ?? ""}
      />
    </>
  );
}
