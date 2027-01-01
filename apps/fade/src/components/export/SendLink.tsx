import type { OffProps } from "@shikanime-studio/design";
import type { SendFailure } from "@shikanime-studio/foundation/sending/failures";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { failureWords } from "@shikanime-studio/foundation/sending/failures";
import { useSendingWords } from "@shikanime-studio/foundation/sending/words";
import { Task } from "@shikanime-studio/foundation/task";
import { useTask } from "@shikanime-studio/foundation/use-task";
import { Effect } from "effect";
import { useWords } from "../../i18n/messages";
import { TRANSFERT_SITE } from "../../lib/config";
import { exportProgressAtom } from "../../lib/export/export-atoms";
import { sendLinkAtom } from "../../lib/export/send-link";
import { openPlaceAtom } from "../../lib/ui-atoms";

/** Sends the photos, and then goes to where they are. */
function useSendLink() {
  const say = useSendingWords();
  const language = useLanguage();
  const { run, task } = useTask();
  const [sending, send] = useAtom(sendLinkAtom, { mode: "promiseExit" });
  const place = useAtomValue(openPlaceAtom);
  const onSend = () => {
    const { pathname, search } = window.location;
    const title = place?.name ?? "";
    const sent = Effect.promise(() =>
      send({ title, back: `${pathname}${search}` }),
    ).pipe(
      Effect.flatten,
      Effect.tap((url) =>
        Effect.sync(() => {
          if (url !== null) window.location.assign(url);
        }),
      ),
    );
    void run(sent, (error: SendFailure) => failureWords(error, say, language));
  };
  return { isSending: sending.waiting, onSend, task };
}

/** Takes the photos to Transfert, where anyone gets them with a link. */
export function SendLink({
  describedBy,
  isReady,
  off,
}: {
  describedBy?: string | undefined;
  isReady: boolean;
  /** Greys it without a connection. */
  off: OffProps;
}) {
  const t = useWords();
  const isBusy = useAtomValue(exportProgressAtom) !== null;
  const { isSending, onSend, task } = useSendLink();
  return (
    <>
      <StudioLeavingButton
        aria-describedby={describedBy}
        isDisabled={!isReady || (isBusy && !isSending)}
        {...off}
        isLoading={isSending}
        label={t("export.link")}
        onClick={onSend}
        to={TRANSFERT_SITE}
        variant="secondary"
      />
      {Task.$is("Failed")(task) && (
        <div className="w-full">
          <Text role="alert">{task.why}</Text>
        </div>
      )}
    </>
  );
}
