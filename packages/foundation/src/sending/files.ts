import type { Again } from "../usual";
import type { FileNotStored } from "./failures";
import type { StoreFile } from "./store-file";
import {
  MaxFileBytes,
  MaxFiles,
} from "@shikanime-studio/transfert-sdk/transfer";
import { Data, Effect, Schedule } from "effect";
import { usualAgain } from "../usual";
import { FileEmpty, FilesTooLarge, FileUnread, TooManyFiles } from "./failures";

/** A file that an app wants to send, whose contents it may still have to make. */
export interface FileToSend {
  readonly name: string;
  /** Its contents. Asked for one file at a time, and once unless it fails. */
  readonly read: Effect.Effect<Blob, unknown>;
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

/** Reads all of them, unless a link can't hold them. */
export const readFiles = Effect.fnUntraced(function* (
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
type OpenLink = Parameters<StoreFile>[0] & {
  readonly arrived: readonly number[];
};

/**
 * Reads files, asks for a link that has room for them, and puts them behind it.
 * Those that are there already don't go again.
 */
export const putFiles = <Link extends OpenLink, E>(
  {
    store,
    again = usualAgain,
  }: { readonly store: StoreFile; readonly again?: Again },
  open: (
    files: readonly { readonly name: string; readonly size: number }[],
  ) => Effect.Effect<Link, E>,
  files: readonly FileToSend[],
  read: ReadFiles,
  report: (step: SendStep) => void,
) =>
  Effect.gen(function* () {
    const ready = yield* readFiles(files, read, report);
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
            schedule: Schedule.exponential(again.pause),
            times: again.times,
            while: mayPass,
          }),
        );
      }
      before += blob.size;
    }
    return link;
  });
