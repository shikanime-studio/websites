import type { OpenedTransfer } from "@shikanime-studio/transfert-sdk/transfer";
import type { Slowest } from "../usual";
import { fileUrl } from "@shikanime-studio/transfert-sdk/transfer";
import { Duration, Effect } from "effect";
import { usualSlowest } from "../usual";
import { FileNotStored } from "./failures";
import { upload } from "./upload";

/** How long a file of this size may take on the slowest connection. */
export const longest = (
  size: number,
  { bytesPerSecond, atLeast }: Slowest = usualSlowest,
) =>
  Duration.sum(
    Duration.fromInputUnsafe(atLeast),
    Duration.seconds(Math.ceil(size / bytesPerSecond)),
  );

/** Puts a file in its place behind a link, straight at Transfert. */
export const storeFile = (
  link: Pick<(typeof OpenedTransfer)["Type"], "id" | "uploadKey"> & {
    readonly site: string;
  },
  position: number,
  { name, blob }: { readonly name: string; readonly blob: Blob },
  onSent: (bytes: number) => void,
): Effect.Effect<void, FileNotStored> => {
  const lost = () => new FileNotStored({ name, status: null });
  return upload({
    method: "PUT",
    address: fileUrl(link.site, link.id, position),
    headers: { authorization: `Bearer ${link.uploadKey}` },
    body: blob,
    onSent,
  }).pipe(
    Effect.timeoutOrElse({
      duration: longest(blob.size),
      orElse: () => Effect.fail(lost()),
    }),
    Effect.catchTag("UploadLost", lost),
    Effect.flatMap((status) =>
      status >= 200 && status < 300
        ? Effect.void
        : Effect.fail(new FileNotStored({ name, status })),
    ),
  );
};
export type StoreFile = typeof storeFile;
