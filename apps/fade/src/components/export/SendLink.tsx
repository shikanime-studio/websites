import type { SendFailure } from "@shikanime-studio/foundation/sending/failures";
import type { Release } from "../../lib/releases/releases";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { failureWords } from "@shikanime-studio/foundation/sending/failures";
import { useSendingWords } from "@shikanime-studio/foundation/sending/words";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Cause, Exit } from "effect";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { exportProgressAtom } from "../../lib/export/export-atoms";
import { sendLinkAtom } from "../../lib/export/send-link";
import { openPlaceAtom } from "../../lib/ui-atoms";

/**
 * Takes the photos, or those of a release, to Transfert, where anyone gets them
 * with a link.
 */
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
  const say = useSendingWords();
  const language = useLanguage();
  const failure = useFailure();
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, send] = useAtom(sendLinkAtom, { mode: "promiseExit" });
  const isBusy = useAtomValue(exportProgressAtom) !== null;
  const place = useAtomValue(openPlaceAtom);
  const onSend = async () => {
    setProblem(null);
    const { pathname, search } = window.location;
    const names = [place?.name, release?.name];
    const exit = await send({
      release,
      title: names.filter((name) => name).join(", "),
      back: `${pathname}${search}`,
    });
    if (Exit.isSuccess(exit)) {
      if (exit.value !== null) window.location.assign(exit.value);
    } else if (!Cause.hasInterruptsOnly(exit.cause)) {
      const own = (error: SendFailure) => failureWords(error, say, language);
      setProblem(failure(exit.cause, own));
    }
  };
  return (
    <>
      <Button
        aria-describedby={describedBy}
        isDisabled={!isReady || (isBusy && !sending.waiting)}
        isLoading={sending.waiting}
        label={t("export.link")}
        onClick={() => void onSend()}
        variant="secondary"
      />
      {problem && (
        <div className="w-full">
          <Text role="alert">{problem}</Text>
        </div>
      )}
    </>
  );
}
