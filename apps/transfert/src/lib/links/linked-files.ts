import type { AllowedPolicy, ZipPolicy } from "../policy";
import type { Transfer, TransferFile } from "../transfer-store";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import {
  LinkLocked,
  LinkPrivate,
  LinkRpcs,
} from "@shikanime-studio/transfert-sdk/links";
import { LinkGone } from "@shikanime-studio/transfert-sdk/sending";
import { Duration, Effect } from "effect";
import { canZip } from "../transfert";

/** What is behind a link, for the pages of the other apps. */

/** As much of a link as is told, or says who may open it. */
export interface Linked {
  readonly transfer: Pick<
    Transfer,
    "id" | "passwordHash" | "title" | "userId"
  > & {
    /** They came with a request for files. */ readonly isReceived: boolean;
  };
  readonly files: ReadonlyArray<
    Pick<TransferFile, "filename" | "position" | "sizeBytes" | "storedIn">
  >;
}

export interface LinkedFilesOptions {
  /** The pages that may ask with the cookies of who looks at them. */
  readonly origins: readonly string[];
  /** What Transfert puts in a zip. */
  readonly zipped: ZipPolicy;
  readonly find: (id: string) => Promise<Linked | null>;
  readonly mayOpen: (
    transfer: Linked["transfer"],
    headers: Headers,
  ) => Promise<boolean>;
}

/**
 * Lets a page of these sites read an answer that depends on cookies: those of
 * the sender and of who gave the password go along.
 */
export function readableFrom(
  request: Request,
  answer: Response,
  origins: readonly string[],
): Response {
  const headers = new Headers(answer.headers);
  headers.append("vary", "origin");
  const origin = request.headers.get("origin");
  if (origin !== null && origins.includes(origin)) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-credentials", "true");
  }
  if (request.method === "OPTIONS") {
    headers.set("access-control-allow-methods", "GET, POST");
    headers.set("access-control-allow-headers", "content-type");
  }
  const { status } = answer;
  return new Response(answer.body, { status, headers });
}

/** What a browser asks before it asks. */
export const allowReading = (
  request: Request,
  origins: readonly string[],
  { readingFor }: Pick<AllowedPolicy, "readingFor">,
) => {
  const seconds = String(Duration.toSeconds(readingFor));
  const headers = { "access-control-max-age": seconds };
  const allowed = new Response(null, { status: 204, headers });
  return readableFrom(request, allowed, origins);
};

export async function answerLinks(
  request: Request,
  { origins, zipped, find, mayOpen }: LinkedFilesOptions,
): Promise<Response> {
  const handlers = LinkRpcs.toLayer({
    look: Effect.fnUntraced(function* ({ id }) {
      const found = yield* Effect.promise(() => find(id));
      if (!found) return yield* new LinkGone();
      const { transfer, files } = found;
      const isOpen = yield* Effect.promise(() =>
        mayOpen(transfer, request.headers),
      );
      if (!isOpen) {
        return yield* transfer.isReceived
          ? new LinkPrivate()
          : new LinkLocked();
      }
      return {
        title: transfer.title,
        isZipped: canZip(files, zipped),
        files: files.map(({ position, filename, sizeBytes }) => ({
          ...{ position, name: filename, size: sizeBytes },
        })),
      };
    }),
  });
  const answer = await answerRpc(LinkRpcs, handlers, request);
  answer.headers.set("cache-control", "private, no-store");
  return readableFrom(request, answer, origins);
}
