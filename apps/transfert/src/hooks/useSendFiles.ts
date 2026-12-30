import type { Details } from "@shikanime-studio/sdk/details";
import type { PhaseEvent } from "../lib/phase";
import { useAtomSet } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { usePerform } from "@shikanime-studio/foundation/outbox-atoms";
import { Cause, Effect, Exit, Schema } from "effect";
import { randomTransferId, UploadIntentSchema } from "../lib/transfert";
import { eraseFiles, keepFiles } from "../lib/waiting/kept-files";
import { outbox, sendNowAtom } from "../lib/waiting/outbox";
import { FilesRefused, SendFiles } from "../lib/waiting/send-files";

const canBeSent = Schema.is(UploadIntentSchema);

const failed: PhaseEvent = { _tag: "fail", reason: "failed" };

/** Puts files behind a link: now, or as soon as there is a connection. */
export function useSendFiles() {
  const user = useStudioUser();
  const language = useLanguage();
  const perform = usePerform(outbox);
  const sendNow = useAtomSet(sendNowAtom, { mode: "promiseExit" });
  return async (
    files: readonly File[],
    details: Details,
    recipients: readonly string[],
  ): Promise<PhaseEvent> => {
    const transfer = SendFiles.make({
      id: randomTransferId(),
      files: files.map(({ name, size }) => ({ filename: name, size })),
      details,
      ...(recipients.length > 0 ? { recipients, language } : {}),
    });
    if (!user || !canBeSent(transfer)) return failed;
    const { id } = transfer;
    // Before they are sent, so that closing the page loses nothing.
    const kept = await Effect.runPromiseExit(keepFiles(id, user.id, files));
    const exit = Exit.isSuccess(kept)
      ? await perform(transfer)
      : await sendNow({ transfer, files });
    if (Exit.isSuccess(exit)) {
      return exit.value === "waiting"
        ? { _tag: "wait" }
        : {
            _tag: "linkReady",
            id,
            access: details.password === null ? "link" : "password",
          };
    }
    await Effect.runPromise(eraseFiles(id));
    const error = Cause.squash(exit.cause);
    if (!(error instanceof FilesRefused)) return failed;
    const { reason } = error;
    return reason === "full" || reason === "studioFull"
      ? { _tag: "fail", reason }
      : failed;
  };
}
