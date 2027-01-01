import type { Duration } from "effect";
import type {
  SendFilesType,
  SendingProgress,
  TransferServer,
} from "./send-files";
import {
  defaultLanguage,
  languageOf,
} from "@shikanime-studio/design/i18n/languages";
import { ChangeLost } from "@shikanime-studio/foundation/failed-change";
import { studioOutbox } from "@shikanime-studio/foundation/outbox-atoms";
import { longest } from "@shikanime-studio/foundation/sending/store-file";
import { upload } from "@shikanime-studio/foundation/sending/upload";
import { addressesIn } from "@shikanime-studio/transfert-sdk/recipients";
import { Effect, Layer, SubscriptionRef } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { invalidate } from "effect/reactivity/Reactivity";
import { client } from "../../rpc/client";
import { session } from "../auth-client";
import { PAGE_POLICY } from "../config";
import { transfersKey } from "../transfers-atoms";
import { eraseFiles, keptFiles } from "./kept-files";
import { FilesRefused, NoAnswer, SendFiles, sendFiles } from "./send-files";

const slowest = {
  bytesPerSecond: PAGE_POLICY.slowestUpload,
  atLeast: PAGE_POLICY.storedWithin,
};

const answeredIn = <A, E>(
  ask: Effect.Effect<A, E>,
  within: Duration.Duration,
) =>
  Effect.timeoutOrElse(ask, {
    duration: within,
    orElse: () => Effect.fail(new NoAnswer({})),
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
      ? new NoAnswer({})
      : new FilesRefused({ reason: String(status) });

/** The answer of the server, as far as it can be told from having none. */
const server: TransferServer = {
  reserve: ({ id, files, details, recipients }) =>
    answeredIn(
      Effect.map(
        client.createTransfer({ id, files, details, recipients }).pipe(
          Effect.mapError((error) =>
            error._tag === "TransferRefused"
              ? new FilesRefused({ reason: error.reason })
              : // Who has to sign in again keeps their files until then.
                new NoAnswer({ cause: error }),
          ),
        ),
        ({ arrived }) => arrived,
      ),
      PAGE_POLICY.reservedWithin,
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
        Effect.mapError(() => new NoAnswer({})),
        Effect.map(refusalIn),
        Effect.flatMap((refusal) =>
          refusal ? Effect.fail(refusal) : Effect.void,
        ),
      ),
      longest(file.size, slowest),
    ),
  tell: ({ id, recipients = [], language }) =>
    recipients.length === 0
      ? Effect.void
      : client
          .emailTransfer(id, {
            addresses: addressesIn(recipients.join(" ")).addresses,
            language: languageOf(language ?? "") ?? defaultLanguage,
          })
          .pipe(
            Effect.timeout(PAGE_POLICY.answersWithin),
            Effect.ignore({ log: true }),
          ),
};

const sending = Effect.runSync(
  SubscriptionRef.make<SendingProgress | null>(null),
);
export const report = (progress: SendingProgress) =>
  Effect.runSync(SubscriptionRef.set(sending, progress));

/** How far the files are that were sent last, or null before any were. */
export const progressAtom = Atom.subscriptionRef(sending);

const runtime = Atom.runtime(Layer.empty);

/** The files that wait for the server on this device. */
export const outbox = studioOutbox({
  runtime,
  schema: SendFiles,
  deliver: sendFiles(server, keptFiles, report),
  refusal: FilesRefused,
  touches: () => [transfersKey],
  release: ({ id }) => eraseFiles(id),
  patience: PAGE_POLICY.sentWithin,
  session,
});

interface SentNow {
  readonly transfer: SendFilesType;
  /** Those of the device. */
  readonly files: readonly Blob[];
}

/** Sent now, or not at all. */
export const sendNow = ({ transfer, files }: SentNow) =>
  sendFiles(
    server,
    () => Effect.succeed(files),
    report,
  )(transfer).pipe(
    Effect.catchTag("NoAnswer", () => Effect.fail(new ChangeLost())),
    Effect.andThen(invalidate([transfersKey])),
    Effect.as("sent" as const),
  );

/** For a browser that keeps nothing. */
export const sendNowAtom = runtime.fn<SentNow>()(sendNow);
