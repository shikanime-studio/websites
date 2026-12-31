import type { Details } from "@shikanime-studio/transfert-sdk/details";
import type { ChosenFile } from "../lib/boites/picking";
import type { Problem } from "../lib/phase";
import type { SendFilesType } from "../lib/waiting/send-files";
import { useAtomSet } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { usePerform } from "@shikanime-studio/foundation/outbox-atoms";
import { randomTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { Cause, Effect, Exit, Predicate, Schema } from "effect";
import { isOfBoites } from "../lib/boites/picking";
import { dropContents, noteSentAs } from "../lib/handover/handovers";
import { PhaseEvent } from "../lib/phase";
import {
  bytesToSend,
  MAX_UPLOAD_SIZE,
  UploadIntentSchema,
} from "../lib/transfert";
import { eraseFiles, keepFiles } from "../lib/waiting/kept-files";
import { outbox, sendNowAtom } from "../lib/waiting/outbox";
import { FilesRefused, SendFiles } from "../lib/waiting/send-files";
import { sendLargeAtom } from "../lib/waiting/send-large";

const canBeSent = Schema.is(UploadIntentSchema);

/** What someone can do something about. */
const isTold = Schema.is(
  Schema.Literals(["full", "studioFull", "changed", "notAllowed"]),
);

const problemOf = (error: unknown): Problem => {
  if (error instanceof FilesRefused && isTold(error.reason)) {
    return error.reason;
  }
  if (
    Predicate.isTagged(error, "Denied") ||
    Predicate.isTagged(error, "NotAllowed")
  ) {
    return "notAllowed";
  }
  return Predicate.isTagged(error, "Full") ||
    Predicate.isTagged(error, "StudioFull")
    ? "noRoom"
    : "failed";
};

const failed = PhaseEvent.Fail({ reason: "failed" });

const toSend = (file: ChosenFile) => ({
  ...{ filename: file.name, size: file.size },
  ...(isOfBoites(file) && { revision: file.revision }),
});

const isFile = (file: ChosenFile): file is File => !isOfBoites(file);

/** With those of the device replaced by what they are in Boites. */
const inPlaceOf = (
  files: readonly ChosenFile[],
  entries: readonly ChosenFile[],
): readonly ChosenFile[] => {
  const left = entries[Symbol.iterator]();
  return files.map((file) =>
    isFile(file) ? (left.next().value ?? file) : file,
  );
};

type Sent = Exit.Exit<"sent" | "waiting", unknown>;

/** Sends a transfer: as soon as there is a connection, if it can wait. */
function useSendUsual() {
  const user = useStudioUser();
  const perform = usePerform(outbox);
  const sendNow = useAtomSet(sendNowAtom, { mode: "promiseExit" });
  return async (
    transfer: SendFilesType,
    files: readonly File[],
    /** Run once they are kept, just before they go. */
    beforeSending: () => Promise<void>,
  ): Promise<Sent> => {
    if (!user) return Exit.fail("signedOut");
    const { id } = transfer;
    // Before they are sent, so that closing the page loses nothing.
    const kept = await Effect.runPromiseExit(keepFiles(id, user.id, files));
    await beforeSending();
    const exit = Exit.isSuccess(kept)
      ? await perform(transfer)
      : await sendNow({ transfer, files });
    if (Exit.isFailure(exit)) await Effect.runPromise(eraseFiles(id));
    return exit;
  };
}

/** Notes for the app that handed the files over what became of them. */
const notesFor = (handover: string | null) => ({
  sentAs: (id: string | null) =>
    Effect.runPromise(
      handover === null ? Effect.void : noteSentAs(handover, id),
    ),
  sent: () =>
    Effect.runPromise(handover === null ? Effect.void : dropContents(handover)),
});

/** Puts files behind a link: now, or as soon as there is a connection. */
export function useSendFiles() {
  const language = useLanguage();
  const sendUsual = useSendUsual();
  const sendLarge = useAtomSet(sendLargeAtom, { mode: "promiseExit" });
  return async (
    files: readonly ChosenFile[],
    details: Details,
    recipients: readonly string[],
    /** What another app handed over, when the files are from it. */
    handover: string | null,
  ): Promise<PhaseEvent> => {
    const id = randomTransferId();
    const transferOf = (chosen: readonly ChosenFile[]) =>
      SendFiles.make({
        id,
        files: chosen.map(toSend),
        details,
        ...(recipients.length > 0 ? { recipients, language } : {}),
      });
    const mine = files.filter(isFile);
    const note = notesFor(handover);
    const isLarge = bytesToSend(files) > MAX_UPLOAD_SIZE;
    const transfer = transferOf(files);
    if (!isLarge && !canBeSent(transfer)) return failed;
    const exit = isLarge
      ? await sendLarge({
          ...{ id, files: mine },
          transferOf: (entries) => transferOf(inPlaceOf(files, entries)),
        })
      : // Before as well: the app may ask what became of it at any time.
        await sendUsual(transfer, mine, () => note.sentAs(id));
    if (Exit.isFailure(exit)) {
      await note.sentAs(null);
      const reason = problemOf(Cause.squash(exit.cause));
      const needsBoites = isLarge && reason === "notAllowed";
      return PhaseEvent.Fail({ reason: needsBoites ? "needsBoites" : reason });
    }
    if (isLarge) await note.sentAs(id);
    await note.sent();
    if (exit.value === "waiting") return PhaseEvent.Wait();
    const access = details.password === null ? "link" : "password";
    return PhaseEvent.LinkReady({ id, access });
  };
}
