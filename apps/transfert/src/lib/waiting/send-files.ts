import { Data, Effect, Schema } from "effect";
import { DetailsSchema, TransferIdSchema } from "../transfert";

/** Files to put behind a link. Their contents are kept apart: see `KeptFiles`. */
export const SendFiles = Schema.TaggedStruct("sendFiles", {
  /** Made on the device, so that asking twice makes one link. */
  id: TransferIdSchema,
  files: Schema.Array(
    Schema.Struct({ filename: Schema.String, size: Schema.Number }),
  ),
  details: Schema.optional(DetailsSchema),
});
export type SendFilesType = (typeof SendFiles)["Type"];

/** Nothing came back, or nothing that says that it can't be done. */
export class NoAnswer extends Data.TaggedError("NoAnswer") {}

/** They can't be sent, however often it is tried. */
export class FilesRefused extends Schema.TaggedError<FilesRefused>()(
  "FilesRefused",
  { reason: Schema.String },
) {}

type Answer<A> = Effect.Effect<A, NoAnswer | FilesRefused>;

export interface TransferServer {
  /** Makes the link, and says which contents it has from an earlier time. */
  readonly reserve: (transfer: SendFilesType) => Answer<readonly number[]>;
  readonly store: (
    id: string,
    position: number,
    file: Blob,
    /** Told now and then how many bytes of it have gone. */
    onSent: (bytes: number) => void,
  ) => Answer<void>;
}

/** Where the contents of a transfer are, or null when they are gone. */
export type KeptFiles = (id: string) => Effect.Effect<readonly Blob[] | null>;

/** How much of a transfer the server has. */
export interface SendingProgress {
  readonly id: string;
  readonly sentBytes: number;
  readonly totalBytes: number;
}

/** Sends what the server does not have yet, one file after the other. */
export const sendFiles =
  (
    server: TransferServer,
    kept: KeptFiles,
    report: (progress: SendingProgress) => void = () => {},
  ) =>
  (transfer: SendFilesType): Answer<void> =>
    Effect.gen(function* () {
      const arrived = new Set(yield* server.reserve(transfer));
      const missing = transfer.files.flatMap((_, position) =>
        arrived.has(position) ? [] : [position],
      );
      if (missing.length === 0) return;
      const files = yield* kept(transfer.id);
      const { id } = transfer;
      const totalBytes = transfer.files.reduce(
        (sum, { size }) => sum + size,
        0,
      );
      let before = transfer.files.reduce(
        (sum, { size }, position) => sum + (arrived.has(position) ? size : 0),
        0,
      );
      for (const position of missing) {
        const file = files?.[position];
        if (!file) return yield* new FilesRefused({ reason: "lost" });
        const tell = (bytes: number) =>
          report({
            id,
            // What goes over the wire is a little more than the file.
            sentBytes: before + Math.min(bytes, file.size),
            totalBytes,
          });
        tell(0);
        yield* server.store(id, position, file, tell);
        before += file.size;
      }
    });
