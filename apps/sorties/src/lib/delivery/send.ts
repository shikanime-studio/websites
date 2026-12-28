import { MaxFileBytes, MaxFiles } from "@shikanime-studio/app/access/transfer";
import { Effect, Schedule, Schema } from "effect";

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

const sendFile = (delivery: number, position: number, file: File) =>
  Effect.tryPromise({
    try: (signal) =>
      fetch(`/api/deliveries/${String(delivery)}/${String(position)}`, {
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
      schedule: Schedule.exponential("500 millis"),
      times: 3,
      while: mayPass,
    }),
  );

/**
 * Sends the files of a delivery one after the other: together they could take
 * more than the connection of a phone. `onFile` hears which one is on its way.
 */
export const sendFiles = (
  delivery: number,
  files: readonly File[],
  onFile: (position: number) => void,
): Effect.Effect<void, FileNotSent> =>
  Effect.forEach(
    files,
    (file, position) =>
      Effect.andThen(
        Effect.sync(() => {
          onFile(position);
        }),
        sendFile(delivery, position, file),
      ),
    { discard: true },
  );
