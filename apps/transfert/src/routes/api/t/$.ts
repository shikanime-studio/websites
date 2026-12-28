import { mediaTypeOf } from "@shikanime-studio/preview/media-type";
import { freeName } from "@shikanime-studio/vfs";
import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { eq, sql } from "drizzle-orm";
import { zipSync } from "fflate";
import { identity } from "../../../lib/auth";
import { partOf } from "../../../lib/byte-range";
import { createD1Database, inTransfer } from "../../../lib/db";
import { downloadHeaders, previewHeaders } from "../../../lib/file-headers";
import { MAX_UPLOAD_SIZE } from "../../../lib/transfert";
import { transfers } from "../../../schema";

async function sendFile(
  row: typeof transfers.$inferSelect,
  part: ReturnType<typeof partOf>,
  isPreview: boolean,
): Promise<Response> {
  const headers = new Headers(
    isPreview ? previewHeaders(row.filename) : downloadHeaders(row.filename),
  );
  headers.set("accept-ranges", "bytes");
  if (part === "none") {
    headers.set("content-range", `bytes */${String(row.size)}`);
    return new Response(null, { status: 416, headers });
  }
  const object = await env.BUCKET.get(
    row.objectKey || row.id,
    part ? { range: part } : {},
  );
  if (!object) return new Response("not found", { status: 404 });
  if (!part) return new Response(object.body, { headers });
  const { offset, length } = part;
  headers.set(
    "content-range",
    `bytes ${String(offset)}-${String(offset + length - 1)}/${String(row.size)}`,
  );
  return new Response(object.body, { status: 206, headers });
}

/** File-body store endpoint. Metadata rides the RPC; bytes ride this route. */
export const Route = createFileRoute("/api/t/$")({
  server: {
    handlers: {
      POST: async ({ params, request }) => {
        const splat = params._splat ?? "";
        const db = createD1Database();
        const user = await identity.userOf(request.headers);
        if (!user) {
          return new Response("unauthorized", { status: 401 });
        }
        const [row] = await db
          .select()
          .from(transfers)
          .where(eq(transfers.id, splat))
          .limit(1);
        if (!row || row.expiresAt.getTime() < Date.now()) {
          return new Response("not found", { status: 404 });
        }
        if (row.userId !== user.id) {
          return new Response("forbidden", { status: 403 });
        }
        const form = await request.formData();
        const file = form.get("file");
        if (!(file instanceof File)) {
          return new Response("missing file", { status: 400 });
        }
        if (file.size > MAX_UPLOAD_SIZE || file.size !== row.size) {
          return new Response("payload too large", { status: 413 });
        }
        await env.BUCKET.put(row.objectKey || row.id, file, {
          httpMetadata: {
            contentType:
              mediaTypeOf(row.filename) ?? "application/octet-stream",
          },
        });
        return new Response("stored", { status: 200 });
      },
      GET: async ({ params, request }) => {
        const splat = params._splat ?? "";
        const db = createD1Database();
        const dbRows = await db
          .select()
          .from(transfers)
          // `/api/t/<batch>` serves the batch zip; `/api/t/<batch>/<pos>`
          // serves one file. An exact id wins over the batch.
          .where(inTransfer(splat))
          .orderBy(transfers.position);
        const exact = dbRows.find((row) => row.id === splat);
        const rows = (exact ? [exact] : dbRows).filter(
          (row) => row.expiresAt.getTime() >= Date.now(),
        );
        if (rows.length === 0) {
          return new Response("not found", { status: 404 });
        }
        const first = rows[0] as (typeof rows)[number];
        // A zip is made anew each time, and always sent whole.
        const part =
          rows.length === 1
            ? partOf(request.headers.get("range"), first.size)
            : null;
        // `?preview` is the page showing a file, not someone taking it. The
        // parts of a download that was split are one download.
        const isPreview = new URL(request.url).searchParams.has("preview");
        if (!isPreview && part !== "none" && !part?.offset) {
          // The list adds up the files of a link, so any of them will do.
          await db
            .update(transfers)
            .set({ downloads: sql`${transfers.downloads} + 1` })
            .where(eq(transfers.id, first.id));
        }
        if (rows.length === 1) {
          return sendFile(first, part, isPreview);
        }
        // ponytail: whole-batch zipSync buffers all files in memory; stream
        // through fflate's Zip if multi-GB batches show up.
        const entries: Record<string, Uint8Array> = {};
        for (const row of rows) {
          const object = await env.BUCKET.get(row.objectKey || row.id);
          if (object) {
            // Two folders can have a file of the same name.
            const name = freeName(row.filename, new Set(Object.keys(entries)));
            entries[name] = new Uint8Array(await object.arrayBuffer());
          }
        }
        const zipped = zipSync(entries) as Uint8Array;
        return new Response(new Uint8Array(zipped), {
          headers: downloadHeaders(`${splat}.zip`),
        });
      },
    },
  },
});
