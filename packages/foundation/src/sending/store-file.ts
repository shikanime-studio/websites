import type { OpenedTransfer } from "@shikanime-studio/transfert-sdk/transfer";
import { fileUrl } from "@shikanime-studio/transfert-sdk/transfer";
import { Effect } from "effect";
import { FileNotStored } from "./failures";
import { upload } from "./upload";

/** The slowest connection that is waited for, in bytes per second. */
const crawl = 16 * 1024;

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
      duration: `${15 + Math.ceil(blob.size / crawl)} seconds`,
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
