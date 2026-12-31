import type { Details } from "@shikanime-studio/transfert-sdk/details";
import type { ChosenFile } from "../lib/boites/picking";
import type { PhaseEvent } from "../lib/phase";
import { useAtomSet } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { usePerform } from "@shikanime-studio/foundation/outbox-atoms";
import { randomTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { Cause, Effect, Exit, Schema } from "effect";
import { isOfBoites } from "../lib/boites/picking";
import { dropContents, noteSentAs } from "../lib/handover/handovers";
import { UploadIntentSchema } from "../lib/transfert";
import { eraseFiles, keepFiles } from "../lib/waiting/kept-files";
import { outbox, sendNowAtom } from "../lib/waiting/outbox";
import { FilesRefused, SendFiles } from "../lib/waiting/send-files";

const canBeSent = Schema.is(UploadIntentSchema);

/** What someone can do something about. */
const isTold = Schema.is(
  Schema.Literals(["full", "studioFull", "changed", "notAllowed"]),
);

const failed: PhaseEvent = { _tag: "fail", reason: "failed" };

/** Puts files behind a link: now, or as soon as there is a connection. */
export function useSendFiles() {
  const user = useStudioUser();
  const language = useLanguage();
  const perform = usePerform(outbox);
  const sendNow = useAtomSet(sendNowAtom, { mode: "promiseExit" });
  return async (
    files: readonly ChosenFile[],
    details: Details,
    recipients: readonly string[],
    /** What another app handed over, when the files are from it. */
    handover: string | null,
  ): Promise<PhaseEvent> => {
    const transfer = SendFiles.make({
      id: randomTransferId(),
      files: files.map((file) => ({
        ...{ filename: file.name, size: file.size },
        ...(isOfBoites(file) && { revision: file.revision }),
      })),
      details,
      ...(recipients.length > 0 ? { recipients, language } : {}),
    });
    if (!user || !canBeSent(transfer)) return failed;
    const { id } = transfer;
    const here = files.filter((file) => file instanceof File);
    // Before they are sent, so that closing the page loses nothing.
    const kept = await Effect.runPromiseExit(keepFiles(id, user.id, here));
    const note = (sentAs: string | null) =>
      Effect.runPromise(
        handover === null ? Effect.void : noteSentAs(handover, sentAs),
      );
    // Before as well: the app may ask what became of it at any time.
    await note(id);
    const exit = Exit.isSuccess(kept)
      ? await perform(transfer)
      : await sendNow({ transfer, files: here });
    if (Exit.isSuccess(exit)) {
      if (handover !== null) await Effect.runPromise(dropContents(handover));
      return exit.value === "waiting"
        ? { _tag: "wait" }
        : {
            _tag: "linkReady",
            id,
            access: details.password === null ? "link" : "password",
          };
    }
    await Promise.all([note(null), Effect.runPromise(eraseFiles(id))]);
    const error = Cause.squash(exit.cause);
    if (!(error instanceof FilesRefused)) return failed;
    const { reason } = error;
    return isTold(reason) ? { _tag: "fail", reason } : failed;
  };
}
