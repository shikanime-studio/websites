import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { eq, like, or, sql } from "drizzle-orm";
import { zipSync } from "fflate";
import { createAuth } from "../../../lib/auth";
import { createD1Database } from "../../../lib/db";
import { contentTypeFor, isImagePath, MAX_UPLOAD_SIZE } from "../../../lib/transfert";
import { transfers } from "../../../schema";

/** File-body store endpoint. Metadata rides the RPC; bytes ride this route. */
export const Route = createFileRoute("/api/t/$")({
  server: {
    handlers: {
      POST: async ({ params, request }) => {
        const splat = params._splat ?? "";
        const db = createD1Database();
        const auth = createAuth(db);
        const session = await auth.api.getSession({
          headers: request.headers,
        });
        if (!session?.user) {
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
        if (row.userId !== session.user.id) {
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
          httpMetadata: { contentType: contentTypeFor(row.filename) },
        });
        return new Response("stored", { status: 200 });
      },
      GET: async ({ params }) => {
        const splat = params._splat ?? "";
        const db = createD1Database();
        const dbRows = await db
          .select()
          .from(transfers)
          // `/api/t/<batch>` serves the batch zip; `/api/t/<batch>/<pos>`
          // serves one file. An exact-id hit wins over the prefix sweep.
          .where(
            or(eq(transfers.id, splat), like(transfers.id, `${splat}/%`)),
          )
          .orderBy(transfers.position);
        const exact = dbRows.find((row) => row.id === splat);
        const rows = (exact ? [exact] : dbRows).filter(
          (row) => row.expiresAt.getTime() >= Date.now(),
        );
        if (rows.length === 0) {
          return new Response("not found", { status: 404 });
        }
        // Downloads count on the batch link: strip the `/pos` suffix so every
        // file of a transfer increments the same counter.
        const first = rows[0] as (typeof rows)[number];
        const batchId = first.id.includes("/")
          ? first.id.slice(0, first.id.indexOf("/"))
          : first.id;
        await db
          .update(transfers)
          .set({ downloads: sql`${transfers.downloads} + 1` })
          .where(eq(transfers.id, batchId));
        if (rows.length === 1) {
          const row = first;
          const object = await env.BUCKET.get(row.objectKey || row.id);
          if (!object) {
            return new Response("not found", { status: 404 });
          }
          const inline = isImagePath(row.filename);
          return new Response(object.body, {
            headers: {
              "content-type": contentTypeFor(row.filename),
              "content-disposition": `${inline ? "inline" : "attachment"}; filename="${row.filename.replaceAll('"', "")}"`,
            },
          });
        }
        // ponytail: whole-batch zipSync buffers all files in memory; stream
        // through fflate's Zip if multi-GB batches show up.
        const entries: Record<string, Uint8Array> = {};
        for (const row of rows) {
          const object = await env.BUCKET.get(row.objectKey || row.id);
          if (object) {
            entries[row.filename] = new Uint8Array(await object.arrayBuffer());
          }
        }
        const zipped = zipSync(entries) as Uint8Array;
        return new Response(new Uint8Array(zipped), {
          headers: {
            "content-type": "application/zip",
            "content-disposition": `attachment; filename="${batchId}.zip"`,
          },
        });
      },
    },
  },
});
