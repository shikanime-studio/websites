import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { identity } from "../../../../../lib/auth";
import { standingOf } from "../../../../../lib/database";
import { createD1Database } from "../../../../../lib/db";
import { readId } from "../../../../../lib/inputs";
import * as schema from "../../../../../schema";

export const Route = createFileRoute("/api/sorties/$id/photos/$photoId")({
  params: {
    parse: ({ id, photoId }: Record<string, string>) => ({
      id: readId(id),
      photoId: readId(photoId),
    }),
  },
  server: {
    handlers: {
      GET: async ({
        request,
        params,
      }: {
        request: Request;
        params: { id: string; photoId: string };
      }) => {
        const user = await identity.userOf(request.headers);
        if (!user) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        const db = createD1Database();
        const rows = await db
          .select()
          .from(schema.sorties)
          .where(eq(schema.sorties.id, params.id))
          .limit(1);
        const sortie = rows[0];
        if (!sortie || !(await standingOf(db, sortie, user.id))) {
          return Response.json({ error: "Not found" }, { status: 404 });
        }
        const photoRows = await db
          .select()
          .from(schema.sortiePhotos)
          .where(
            and(
              eq(schema.sortiePhotos.id, params.photoId),
              eq(schema.sortiePhotos.sortieId, params.id),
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
            "content-type": photo.contentType,
            "cache-control": "private, max-age=3600",
          },
        });
      },
    },
  },
});
