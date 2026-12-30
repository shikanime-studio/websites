import type {
  SendFilesType,
  SendingProgress,
  TransferServer,
} from "./send-files";
import { ChangeRefused } from "@shikanime-studio/app/outbox";
import { studioOutbox } from "@shikanime-studio/app/outbox-atoms";
import { addressesIn } from "@shikanime-studio/app/sending/recipients";
import { upload } from "@shikanime-studio/app/sending/upload";
import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";
import { Effect, Layer, SubscriptionRef } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { invalidate } from "effect/reactivity/Reactivity";
import { client } from "../../rpc/client";
import { TransferRefused } from "../../rpc/contract";
import { session } from "../auth-client";
import { transfersKey } from "../transfers-atoms";
import { eraseFiles, keptFiles } from "./kept-files";
import { FilesRefused, NoAnswer, SendFiles, sendFiles } from "./send-files";

/** The slowest connection that is waited for, in bytes per second. */
const crawl = 16 * 1024;

const answeredIn = <A, E>(ask: Effect.Effect<A, E>, seconds: number) =>
  Effect.timeoutOrElse(ask, {
    duration: `${seconds} seconds`,
    orElse: () => Effect.fail(new NoAnswer()),
  });

const formOf = (file: Blob) => {
  const form = new FormData();
  form.set("file", file);
  return form;
};

const refusalIn = (status: number): NoAnswer | FilesRefused | null =>
  status >= 200 && status < 300
    ? null
    : // Who has to sign in again keeps their files until then.
      status === 401 || status >= 500
      ? new NoAnswer()
      : new FilesRefused({ reason: String(status) });

/** The answer of the server, as far as it can be told from having none. */
const server: TransferServer = {
  reserve: ({ id, files, details, recipients }) =>
    answeredIn(
      Effect.map(
        Effect.tryPromise({
          try: () => client.createTransfer({ id, files, details, recipients }),
          catch: (error) =>
            error instanceof TransferRefused
              ? new FilesRefused({ reason: error.reason })
              : new NoAnswer(),
        }),
        ({ arrived }) => arrived,
      ),
      15,
    ),
  // File bodies cannot ride the JSON API envelope; each goes as a plain POST to
  // the bytes route, cookie-authenticated like everything else.
  store: (id, position, file, onSent) =>
    answeredIn(
      upload({
        method: "POST",
        address: `/api/t/${id}/${String(position)}`,
        body: formOf(file),
        onSent,
      }).pipe(
        Effect.mapError(() => new NoAnswer()),
        Effect.map(refusalIn),
        Effect.flatMap((refusal) =>
          refusal ? Effect.fail(refusal) : Effect.void,
        ),
      ),
      15 + Math.ceil(file.size / crawl),
    ),
  tell: ({ id, recipients = [], language }) =>
    recipients.length === 0
      ? Effect.void
      : Effect.tryPromise(() =>
          client.emailTransfer(id, {
            addresses: addressesIn(recipients.join(" ")).addresses,
            language: languageOf(language ?? "") ?? defaultLanguage,
          }),
        ).pipe(Effect.timeout("30 seconds"), Effect.ignore),
};

const sending = Effect.runSync(
  SubscriptionRef.make<SendingProgress | null>(null),
);
const report = (progress: SendingProgress) =>
  Effect.runSync(SubscriptionRef.set(sending, progress));

/** How far the files are that were sent last, or null before any were. */
export const progressAtom = Atom.subscriptionRef(sending);

const runtime = Atom.runtime(Layer.empty);

/** The files that wait for the server on this device. */
export const outbox = studioOutbox({
  runtime,
  schema: SendFiles,
  deliver: sendFiles(server, keptFiles, report),
  refusalOf: (error) => (error._tag === "FilesRefused" ? error.reason : null),
  touches: () => [transfersKey],
  release: ({ id }) => eraseFiles(id),
  // Each request has a time of its own, which goes by the size of the file.
  patience: "1 day",
  session,
});

/** For a browser that keeps nothing: sent now, or not at all. */
export const sendNowAtom = runtime.fn<{
  transfer: SendFilesType;
  files: readonly Blob[];
}>()(({ transfer, files }) =>
  sendFiles(
    server,
    () => Effect.succeed(files),
    report,
  )(transfer).pipe(
    Effect.mapError(
      (error) =>
        new ChangeRefused({
          reason: error._tag === "FilesRefused" ? error.reason : "",
        }),
    ),
    Effect.andThen(invalidate([transfersKey])),
    Effect.as("sent" as const),
  ),
);
