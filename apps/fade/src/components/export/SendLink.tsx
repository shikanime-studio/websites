import type { SentLink } from "@shikanime-studio/foundation/sending/files";
import type { Sending } from "../../lib/export/send-link";
import type { Release } from "../../lib/releases/releases";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { SendWindow } from "@shikanime-studio/foundation/sending/window";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { exportProgressAtom } from "../../lib/export/export-atoms";
import { keepSentAtom, sendingAtom } from "../../lib/export/send-link";
import { openPlaceAtom } from "../../lib/ui-atoms";

const APP_NAME = "Fade";

/** Sends the photos, or those of a release, to anyone with a Transfert link. */
export function SendLink({
  describedBy,
  isReady,
  release = null,
}: {
  describedBy?: string | undefined;
  isReady: boolean;
  release?: Release | null;
}) {
  const t = useWords();
  const [sending, setSending] = useState<Sending | null>(null);
  const isBusy = useAtomValue(exportProgressAtom) !== null;
  const place = useAtomValue(openPlaceAtom);
  const choose = useAtomSet(sendingAtom, { mode: "promise" });
  const keep = useAtomSet(keepSentAtom, { mode: "promiseExit" });
  const toast = useToast();
  const names = [place?.name, release?.name];
  const onSent = async (link: SentLink) => {
    if (!sending) return;
    const exit = await keep({ sending, link });
    if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
      toast({ body: t("release.notShared"), type: "error" });
    }
  };
  return (
    <>
      <Button
        aria-describedby={describedBy}
        isDisabled={!isReady || isBusy}
        label={t("export.link")}
        onClick={async () => {
          const chosen = await choose(release);
          if (chosen.files.length > 0) setSending(chosen);
        }}
        variant="secondary"
      />
      <SendWindow
        app={APP_NAME}
        files={sending?.files ?? []}
        isOpen={sending !== null}
        onClose={() => setSending(null)}
        onSent={(link) => void onSent(link)}
        title={names.filter((name) => name).join(", ")}
      />
    </>
  );
}
