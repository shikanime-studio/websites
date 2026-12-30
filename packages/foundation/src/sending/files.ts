import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { Details } from "@shikanime-studio/sdk/details";
import type { Addresses, Recipient } from "@shikanime-studio/sdk/recipients";
import type { FileNotStored, SendFailure } from "./failures";
import type { SendServer } from "./send-server";
import {
  MaxFileBytes,
  MaxFiles,
  transferUrl,
} from "@shikanime-studio/sdk/transfer";
import { Data, Effect, Schedule } from "effect";
import { FileEmpty, FilesTooLarge, FileUnread, TooManyFiles } from "./failures";

/** A file that an app wants to send, whose contents it may still have to make. */
export interface FileToSend {
  readonly name: string;
  /** Its contents. Asked for one file at a time, and once unless it fails. */
  readonly read: Effect.Effect<Blob, unknown>;
}

export interface SendRequest {
  /** Made here, so that trying again goes on with the same link. */
  readonly id: string;
  readonly files: readonly FileToSend[];
  readonly details: Details;
  readonly addresses: (typeof Addresses)["Type"] | readonly [];
  readonly language: Language;
}

/** The link that was sent, for the app that asked for it. */
export interface SentLink {
  readonly id: string;
  /** Where people get the files. */
  readonly url: string;
  /** In milliseconds. Nobody can get the files after it. */
  readonly expiresAt: number;
  /** How many files are behind it. */
  readonly count: number;
  readonly recipients: readonly Recipient[];
}

export type SendStep = Data.TaggedEnum<{
  /** Contents are read, or made. */
  Preparing: { readonly done: number; readonly total: number };
  /** They are on their way, in bytes. */
  Sending: { readonly done: number; readonly total: number };
}>;
// eslint-disable-next-line ts/no-redeclare
export const SendStep = Data.taggedEnum<SendStep>();

/** The contents that were read already, so that trying again is short. */
export type ReadFiles = Map<FileToSend, Blob>;

const readAll = Effect.fnUntraced(function* (
  files: readonly FileToSend[],
  read: ReadFiles,
  report: (step: SendStep) => void,
) {
  const total = files.length;
  if (total > MaxFiles) return yield* new TooManyFiles({ count: total });
  let size = 0;
  return yield* Effect.forEach(files, (file, done) =>
    Effect.gen(function* () {
      report(SendStep.Preparing({ done, total }));
      const { name } = file;
      const blob =
        read.get(file) ??
        (yield* Effect.mapError(
          file.read,
          (cause) => new FileUnread({ name, cause }),
        ));
      read.set(file, blob);
      if (blob.size === 0) return yield* new FileEmpty({ name });
      size += blob.size;
      // Nothing is made for files that can't go.
      if (size > MaxFileBytes) return yield* new FilesTooLarge({ size });
      return { name, blob };
    }),
  );
});

/** The network, or Transfert, which may well be back a second later. */
const mayPass = ({ status }: FileNotStored) => status === null || status >= 500;

/** What it takes to put files behind a link. */
type OpenLink = Parameters<SendServer["store"]>[0] & {
  readonly arrived: readonly number[];
};

/**
 * Reads files, asks for a link that has room for them, and puts them behind it.
 * Those that are there already don't go again.
 */
export const putFiles = <Link extends OpenLink, E>(
  { store }: Pick<SendServer, "store">,
  open: (
    files: readonly { readonly name: string; readonly size: number }[],
  ) => Effect.Effect<Link, E>,
  files: readonly FileToSend[],
  read: ReadFiles,
  report: (step: SendStep) => void,
) =>
  Effect.gen(function* () {
    const ready = yield* readAll(files, read, report);
    const link = yield* open(
      ready.map(({ name, blob }) => ({ name, size: blob.size })),
    );
    const arrived = new Set(link.arrived);
    const total = ready.reduce((sum, { blob }) => sum + blob.size, 0);
    let before = 0;
    for (const [position, { name, blob }] of ready.entries()) {
      const tell = (bytes: number) =>
        report(
          SendStep.Sending({
            done: before + Math.min(bytes, blob.size),
            total,
          }),
        );
      tell(0);
      if (!arrived.has(position)) {
        yield* store(link, position, { name, blob }, tell).pipe(
          Effect.retry({
            schedule: Schedule.exponential("500 millis"),
            times: 3,
            while: mayPass,
          }),
        );
      }
      before += blob.size;
    }
    return link;
  });

/**
 * Reads files, opens a link for them, puts them behind it, and emails it. The
 * emails come last, so that nobody gets a link that is not whole, and one that
 * does not go out is told in the result: the link is there all the same.
 */
export const sendFiles = (
  server: SendServer,
  { id, files, details, addresses, language }: SendRequest,
  read: ReadFiles,
  report: (step: SendStep) => void,
): Effect.Effect<SentLink, SendFailure> =>
  Effect.gen(function* () {
    const { title, ...others } = details;
    const link = yield* putFiles(
      server,
      (files) => server.open({ id, title, files, details: others }),
      files,
      read,
      report,
    );
    const recipients =
      addresses.length === 0
        ? []
        : yield* server.email({ id: link.id, addresses, language }).pipe(
            Effect.orElseSucceed(() =>
              addresses.map((email) => ({
                email,
                outcome: "waiting" as const,
              })),
            ),
          );
    return {
      id: link.id,
      url: transferUrl(link.site, link.id),
      expiresAt: link.expiresAt,
      count: files.length,
      recipients,
    };
  });
