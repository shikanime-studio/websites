import type { FileEntry } from "@shikanime-studio/vfs";
import type { SendFilesType } from "./send-files";
import { boitesAccess } from "@shikanime-studio/foundation/boites/access";
import { Effect } from "effect";
import { throughBoites } from "../boites/passing";
import { boitesRuntime } from "../boites/picking";
import { report, sendNow } from "./outbox";

/** Asks who closes the page whether they mean it, as the rest would be lost. */
const whileOpen = Effect.acquireRelease(
  Effect.sync(() => {
    const askToStay = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", askToStay);
    return askToStay;
  }),
  (askToStay) =>
    Effect.sync(() => window.removeEventListener("beforeunload", askToStay)),
);

interface LargeFiles {
  readonly id: string;
  /** Those of the device. */
  readonly files: readonly File[];
  /** What is sent, once they are in Boites. */
  readonly transferOf: (files: readonly FileEntry[]) => SendFilesType;
}

/**
 * Sends files that are too much for Transfert, by way of Boites. They go now or
 * not at all: a browser may have no room to keep them until later.
 */
export const sendLargeAtom = boitesRuntime.fn<LargeFiles>()(
  ({ id, files, transferOf }) =>
    Effect.scoped(
      Effect.gen(function* () {
        yield* whileOpen;
        // Or it can't be told from files that Boites refuses.
        yield* boitesAccess;
        const totalBytes = files.reduce((sum, { size }) => sum + size, 0);
        return yield* throughBoites({
          folder: `Transfert ${id}`,
          files,
          onSent: (sentBytes) => report({ id, sentBytes, totalBytes }),
          use: (entries) =>
            sendNow({ transfer: transferOf(entries), files: [] }),
        });
      }),
    ),
);
