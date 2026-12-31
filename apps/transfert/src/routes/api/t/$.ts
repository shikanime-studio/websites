import type { TransferFile } from "../../../lib/transfer-store";
import { partOf } from "@shikanime-studio/preview/byte-range";
import {
  downloadHeaders,
  previewHeaders,
} from "@shikanime-studio/preview/file-headers";
import { mediaTypeOf } from "@shikanime-studio/preview/media-type";
import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { Effect, ErrorReporter } from "effect";
import { identity } from "../../../lib/auth";
import { ownBoites } from "../../../lib/boites/boites-server";
import { addressesIn, isInBoites } from "../../../lib/boites/keeping";
import { BOITES_SITE, FADE_SITE } from "../../../lib/config";
import { createD1Database } from "../../../lib/db";
import { mayOpen } from "../../../lib/links/link-pass";
import { readableFrom } from "../../../lib/links/linked-files";
import { downloadedNews } from "../../../lib/news";
import { authSecret } from "../../../lib/secrets";
import { telemetry } from "../../../lib/telemetry";
import { tell } from "../../../lib/tell";
import { countDownload, findTransfer } from "../../../lib/transfer-store";
import { canZip, MAX_UPLOAD_SIZE } from "../../../lib/transfert";
import { zipOf } from "../../../lib/zip";

/** Where the files of a link that are in Boites can be read from, or null. */
const askBoites = (transfer: string) =>
  addressesIn(createD1Database(), BOITES_SITE, transfer).pipe(
    Effect.provide(ownBoites),
    Effect.scoped,
    // Why is in the logs, and not for who opens the link.
    Effect.tapCause(ErrorReporter.report),
    Effect.orElseSucceed(() => null),
    Effect.provide(telemetry),
    Effect.runPromise,
  );

/** The browser gets the file from Boites itself, whole or in part. */
async function sendToBoites(
  file: TransferFile,
  isPreview: boolean,
): Promise<Response> {
  const addressOf = await askBoites(file.transferId);
  if (!addressOf) return new Response("try again", { status: 503 });
  const location = addressOf(file, isPreview ? "show" : "save");
  return new Response(null, {
    status: 302,
    // The address works for some minutes only.
    headers: { location, "cache-control": "private, no-store" },
  });
}

/** Opens each file of a link for its zip, wherever it is. */
async function openerOf(files: readonly TransferFile[]) {
  const [there] = files.filter(isInBoites);
  const addressOf = there ? await askBoites(there.transferId) : null;
  if (there && !addressOf) return null;
  return async (file: TransferFile) => {
    if (!addressOf || !isInBoites(file)) {
      return (await env.BUCKET.get(file.objectKey))?.body ?? null;
    }
    const answer = await fetch(addressOf(file, "save"));
    return answer.ok ? answer.body : null;
  };
}

async function sendFile(
  { filename, objectKey, sizeBytes }: TransferFile,
  part: ReturnType<typeof partOf>,
  isPreview: boolean,
): Promise<Response> {
  const headers = new Headers(
    isPreview ? previewHeaders(filename) : downloadHeaders(filename),
  );
  headers.set("accept-ranges", "bytes");
  if (part === "none") {
    headers.set("content-range", `bytes */${String(sizeBytes)}`);
    return new Response(null, { status: 416, headers });
  }
  const object = await env.BUCKET.get(objectKey, part ? { range: part } : {});
  if (!object) return new Response("not found", { status: 404 });
  if (!part) return new Response(object.body, { headers });
  const { offset, length } = part;
  headers.set(
    "content-range",
    `bytes ${String(offset)}-${String(offset + length - 1)}/${String(sizeBytes)}`,
  );
  return new Response(object.body, { status: 206, headers });
}

const notFound = () => new Response("not found", { status: 404 });

/**
 * The files that an address is about: `<link>` for all those behind it, and
 * `<link>/<position>` for one of them. Null when there are none.
 */
async function filesAt(splat = "") {
  const [id = "", position, ...rest] = splat.split("/");
  if (rest.length > 0) return null;
  const found = await findTransfer(createD1Database(), id);
  if (!found) return null;
  const files = found.files.filter(
    (file) => position === undefined || position === String(file.position),
  );
  const [first] = files;
  return first
    ? {
        transfer: { ...found.transfer, isReceived: found.received !== null },
        ...{ files, first },
      }
    : null;
}

/** One file, or all of them in a zip, for who may open the link. */
async function readFiles(
  splat: string | undefined,
  request: Request,
): Promise<Response> {
  const found = await filesAt(splat);
  if (!found) return notFound();
  const { files, first, transfer } = found;
  const isOpen = await mayOpen(
    Effect.runSync(authSecret),
    transfer,
    request.headers,
    identity.userOf,
  );
  if (!isOpen) return new Response("not for you", { status: 403 });
  // A zip is made anew each time, and always sent whole.
  const part =
    files.length === 1
      ? partOf(request.headers.get("range"), first.sizeBytes)
      : null;
  // `?preview` is the page showing a file, not someone taking it. The
  // parts of a download that was split are one download.
  const isPreview = new URL(request.url).searchParams.has("preview");
  if (!isPreview && part !== "none" && !part?.offset) {
    const before = await countDownload(createD1Database(), transfer.id);
    // Trying one's own link is no news.
    if (
      before === 0 &&
      (await identity.userOf(request.headers))?.id !== transfer.userId
    ) {
      const name = transfer.title ?? first.filename;
      tell([transfer.userId], downloadedNews(transfer.id, name));
    }
  }
  if (files.length === 1) {
    return isInBoites(first)
      ? sendToBoites(first, isPreview)
      : sendFile(first, part, isPreview);
  }
  if (!canZip(files)) return new Response("one by one", { status: 413 });
  const open = await openerOf(files);
  if (!open) return new Response("try again", { status: 503 });
  const zip = zipOf(
    files.map((row) => ({ name: row.filename, open: () => open(row) })),
  );
  return new Response(zip, {
    headers: downloadHeaders(`${transfer.title ?? transfer.id}.zip`),
  });
}

/** File-body store endpoint. Metadata rides the RPC; bytes ride this route. */
export const Route = createFileRoute("/api/t/$")({
  server: {
    handlers: {
      POST: async ({ params, request }) => {
        const user = await identity.userOf(request.headers);
        if (!user) {
          return new Response("unauthorized", { status: 401 });
        }
        const found = await filesAt(params._splat);
        if (found?.files.length !== 1) return notFound();
        // What is in Boites came from there.
        if (isInBoites(found.first)) return notFound();
        const { first: row, transfer } = found;
        if (transfer.userId !== user.id) {
          return new Response("forbidden", { status: 403 });
        }
        const form = await request.formData();
        const file = form.get("file");
        if (!(file instanceof File)) {
          return new Response("missing file", { status: 400 });
        }
        if (file.size > MAX_UPLOAD_SIZE || file.size !== row.sizeBytes) {
          return new Response("payload too large", { status: 413 });
        }
        await env.BUCKET.put(row.objectKey, file, {
          httpMetadata: {
            contentType:
              mediaTypeOf(row.filename) ?? "application/octet-stream",
          },
        });
        return new Response("stored", { status: 200 });
      },
      GET: async ({ params, request }) =>
        readableFrom(request, await readFiles(params._splat, request), [
          FADE_SITE,
        ]),
    },
  },
});
