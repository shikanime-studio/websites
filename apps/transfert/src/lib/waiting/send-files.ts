import { Data, Effect, Schema } from "effect";
import { TransferIdSchema } from "../transfert";

/** Files to put behind a link. Their contents are kept apart: see `KeptFiles`. */
export const SendFiles = Schema.TaggedStruct("sendFiles", {
  /** Made on the device, so that asking twice makes one link. */
  id: TransferIdSchema,
  files: Schema.Array(
    Schema.Struct({ filename: Schema.String, size: Schema.Number }),
  ),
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
  readonly store: (id: string, position: number, file: Blob) => Answer<void>;
}

/** Where the contents of a transfer are, or null when they are gone. */
export type KeptFiles = (id: string) => Effect.Effect<readonly Blob[] | null>;

/** Sends what the server does not have yet, one file after the other. */
export const sendFiles =
  (server: TransferServer, kept: KeptFiles) =>
  (transfer: SendFilesType): Answer<void> =>
    Effect.gen(function* () {
      const arrived = new Set(yield* server.reserve(transfer));
      const missing = transfer.files.flatMap((_, position) =>
        arrived.has(position) ? [] : [position],
      );
      if (missing.length === 0) return;
      const files = yield* kept(transfer.id);
      for (const position of missing) {
        const file = files?.[position];
        if (!file) return yield* new FilesRefused({ reason: "lost" });
        yield* server.store(transfer.id, position, file);
      }
    });
