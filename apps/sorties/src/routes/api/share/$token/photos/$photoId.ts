import { hiddenFile } from "@shikanime-studio/design/search/page-tags";
import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { Schema } from "effect";
import { createD1Database } from "../../../../../lib/db";
import { read, readId } from "../../../../../lib/inputs";
import * as schema from "../../../../../schema";

export const Route = createFileRoute("/api/share/$token/photos/$photoId")({
  params: {
    parse: ({ token, photoId }: Record<string, string>) => ({
      token: read(Schema.NonEmptyString, token),
      photoId: readId(photoId),
    }),
  },
  server: {
    handlers: {
      GET: async ({
        params,
      }: {
        params: { token: string; photoId: string };
      }) => {
        const db = createD1Database();
        const rows = await db
          .select({ id: schema.sorties.id })
          .from(schema.sorties)
          .where(eq(schema.sorties.shareToken, params.token))
          .limit(1);
        const sortie = rows[0];
        if (!sortie) {
          return Response.json({ error: "Not found" }, { status: 404 });
        }
        const photoRows = await db
          .select()
          .from(schema.sortiePhotos)
          .where(
            and(
              eq(schema.sortiePhotos.id, params.photoId),
              eq(schema.sortiePhotos.sortieId, sortie.id),
            ),
          )
          .limit(1);
        const photo = photoRows[0];
        if (!photo) {
          return Response.json({ error: "Not found" }, { status: 404 });
        }
        const object = await env.PHOTOS.get(photo.objectKey);
        if (!object) {
          return Response.json({ error: "Not found" }, { status: 404 });
        }
        return new Response(object.body, {
          headers: {
            ...hiddenFile,
            "content-type": photo.contentType,
            "cache-control": "public, max-age=300",
          },
        });
      },
    },
  },
});
