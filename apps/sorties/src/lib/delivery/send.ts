import type { PagePolicy } from "../policy";
import {
  MaxFileBytes,
  MaxFiles,
} from "@shikanime-studio/transfert-sdk/transfer";
import { Effect, Schedule, Schema, Stream } from "effect";

/** Why these files can't be sent together, before anything is. */
export type Fault =
  | { readonly key: "files.tooMany" }
  | { readonly key: "files.wrongSize"; readonly name: string };

export function faultOf(
  files: ReadonlyArray<Pick<File, "name" | "size">>,
): Fault | null {
  if (files.length > MaxFiles) return { key: "files.tooMany" };
  const wrong = files.find(({ size }) => size < 1 || size > MaxFileBytes);
  return wrong ? { key: "files.wrongSize", name: wrong.name } : null;
}

/** A file did not get through. `status` is null when nothing answered. */
export class FileNotSent extends Schema.TaggedError<FileNotSent>()(
  "FileNotSent",
  { status: Schema.NullOr(Schema.Number) },
) {}

/** The network, or Transfert, which may well be back a second later. */
const mayPass = ({ status }: FileNotSent) => status === null || status >= 500;

interface Sending extends Pick<PagePolicy, "uploadPause" | "uploadTries"> {
  readonly delivery: string;
}

const sendFile = (
  { delivery, uploadPause, uploadTries }: Sending,
  position: number,
  file: File,
) =>
  Effect.tryPromise({
    try: (signal) =>
      fetch(`/api/deliveries/${delivery}/${String(position)}`, {
        method: "PUT",
        body: file,
        signal,
      }),
    catch: () => new FileNotSent({ status: null }),
  }).pipe(
    Effect.flatMap(({ ok, status }) =>
      ok ? Effect.void : Effect.fail(new FileNotSent({ status })),
    ),
    Effect.retry({
      schedule: Schedule.exponential(uploadPause),
      times: uploadTries,
      while: mayPass,
    }),
  );

/** Which file is on its way, out of how many. */
export interface Progress {
  readonly done: number;
  readonly total: number;
}

/**
 * Sends the files of a delivery one after the other: together they could take
 * more than the connection of a phone. Tells which one is on its way.
 */
export const sendFiles = (
  sending: Sending,
  files: readonly File[],
): Stream.Stream<Progress, FileNotSent> =>
  Stream.flatMap(Stream.fromIterable(files.entries()), ([position, file]) =>
    Stream.concat(
      Stream.succeed({ done: position + 1, total: files.length }),
      Stream.drain(Stream.fromEffect(sendFile(sending, position, file))),
    ),
  );
