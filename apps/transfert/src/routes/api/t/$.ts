import type { TransferFile } from "../../../lib/transfer-store";
import { partOf } from "@shikanime-studio/preview/byte-range";
import {
  downloadHeaders,
  previewHeaders,
} from "@shikanime-studio/preview/file-headers";
import { mediaTypeOf } from "@shikanime-studio/preview/media-type";
import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { Effect } from "effect";
import { identity } from "../../../lib/auth";
import { FADE_SITE } from "../../../lib/config";
import { createD1Database } from "../../../lib/db";
import { mayOpen } from "../../../lib/links/link-pass";
import { readableFrom } from "../../../lib/links/linked-files";
import { downloadedNews } from "../../../lib/news";
import { authSecret } from "../../../lib/secrets";
import { tell } from "../../../lib/tell";
import { countDownload, findTransfer } from "../../../lib/transfer-store";
import { MAX_UPLOAD_SIZE } from "../../../lib/transfert";
import { zipOf } from "../../../lib/zip";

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
    return sendFile(first, part, isPreview);
  }
  const zip = zipOf(
    files.map((row) => ({
      name: row.filename,
      open: async () => (await env.BUCKET.get(row.objectKey))?.body ?? null,
    })),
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
