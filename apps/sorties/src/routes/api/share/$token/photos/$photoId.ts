import { hiddenFile } from "@shikanime-studio/design/search/page-tags";
import { createFileRoute } from "@tanstack/react-router";
import { and, eq } from "drizzle-orm";
import { Schema } from "effect";
import { read, readId } from "../../../../../lib/inputs";
import { oldPhoto, openDatabase } from "../../../../../platform";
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
        const db = openDatabase();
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
        const body = await oldPhoto(photo.objectKey);
        if (!body) {
          return Response.json({ error: "Not found" }, { status: 404 });
        }
        return new Response(body, {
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
