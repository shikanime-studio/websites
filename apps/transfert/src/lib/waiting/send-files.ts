import { DetailsSchema } from "@shikanime-studio/transfert-sdk/details";
import { Data, Effect, Schema } from "effect";
import { bytesToSend, isOnDevice, TransferIdSchema } from "../transfert";

/** Files to put behind a link. Their contents are kept apart: see `KeptFiles`. */
export const SendFiles = Schema.TaggedStruct("sendFiles", {
  /** Made on the device, so that asking twice makes one link. */
  id: TransferIdSchema,
  files: Schema.Array(
    Schema.Struct({
      filename: Schema.String,
      size: Schema.Number,
      /** Of a file that is in Boites, and stays there. */
      revision: Schema.optional(Schema.String),
    }),
  ),
  details: Schema.optional(DetailsSchema),
  /** Who gets the link by email, once the files are there. */
  recipients: Schema.optional(Schema.Array(Schema.String)),
  language: Schema.optional(Schema.String),
});
export type SendFilesType = (typeof SendFiles)["Type"];

/** Nothing came back, or nothing that says that it can't be done. */
export class NoAnswer extends Data.TaggedError("NoAnswer")<{
  /** What is known of why, if anything. */
  readonly cause?: unknown;
}> {}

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
  /**
   * Emails the link to who should get it. The files are there by now, so what
   * goes wrong is told in the list of links, and stops nothing.
   */
  readonly tell: (transfer: SendFilesType) => Effect.Effect<void>;
}

/**
 * Where the contents of a transfer are, but for the files in Boites. Null when
 * they are gone.
 */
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
      const own = transfer.files
        .map((file, position) => ({ ...file, position }))
        .filter(isOnDevice)
        .map((file, at) => ({ ...file, at }));
      const missing = own.filter(({ position }) => !arrived.has(position));
      if (missing.length === 0) return yield* server.tell(transfer);
      const files = yield* kept(transfer.id);
      const { id } = transfer;
      const totalBytes = bytesToSend(own);
      let before = totalBytes - bytesToSend(missing);
      for (const { position, at } of missing) {
        const file = files?.[at];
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
      yield* server.tell(transfer);
    });
