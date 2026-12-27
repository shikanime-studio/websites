import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { identity } from "../../../../lib/auth";
import { createD1Database } from "../../../../lib/db";
import {
  isAllowedImageType,
  MAX_PHOTO_BYTES,
  photoObjectKey,
} from "../../../../lib/sortie/sortie";
import * as schema from "../../../../schema";

export const Route = createFileRoute("/api/sorties/$id/photos")({
  params: {
    parse: ({ id }: Record<string, string>) => ({
      id: z.coerce.number().int().positive().parse(id),
    }),
  },
  server: {
    handlers: {
      POST: async ({
        request,
        params,
      }: {
        request: Request;
        params: { id: number };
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
        if (!sortie || sortie.photographerId !== user.id) {
          return Response.json({ error: "Not found" }, { status: 404 });
        }

        const form = await request.formData();
        const file = form.get("file");
        if (!(file instanceof File)) {
          return Response.json({ error: "Missing file" }, { status: 400 });
        }
        const parseResult = z
          .object({
            type: z.string(),
            size: z.number(),
          })
          .refine((v) => isAllowedImageType(v.type), "Unsupported image type")
          .refine((v) => v.size <= MAX_PHOTO_BYTES, "Photo exceeds 25 MiB")
          .safeParse({ type: file.type, size: file.size });
        if (!parseResult.success) {
          return Response.json(
            { error: parseResult.error.issues[0]?.message ?? "Invalid file" },
            { status: 400 },
          );
        }

        const now = new Date();
        const inserted = await db
          .insert(schema.sortiePhotos)
          .values({
            sortieId: sortie.id,
            objectKey: "pending",
            contentType: file.type,
            size: file.size,
            uploadedBy: user.id,
            createdAt: now,
          })
          .returning();
        const photoRow = inserted[0];
        if (!photoRow) {
          return Response.json(
            { error: "Failed to record photo" },
            { status: 500 },
          );
        }

        const objectKey = photoObjectKey(sortie.id, photoRow.id, file.type);
        await env.PHOTOS.put(objectKey, file.stream(), {
          httpMetadata: { contentType: file.type },
        });
        await db
          .update(schema.sortiePhotos)
          .set({ objectKey })
          .where(eq(schema.sortiePhotos.id, photoRow.id));

        const deliveryReady =
          sortie.status === "completed" && !sortie.deliveryReadyAt;
        if (deliveryReady) {
          await db
            .update(schema.sorties)
            .set({ deliveryReadyAt: now, updatedAt: now })
            .where(eq(schema.sorties.id, sortie.id));
        }
        if (sortie.clientId !== user.id) {
          await db.insert(schema.notifications).values({
            userId: sortie.clientId,
            type: deliveryReady ? "photos_ready" : "photos_added",
            title: deliveryReady ? "Photos ready" : "New photos",
            message: deliveryReady
              ? `${sortie.title}: your photos are ready to download`
              : `${sortie.title}: new photos were added`,
            relatedId: sortie.id,
            relatedType: "sortie",
            createdAt: now,
          });
        }

        return Response.json(
          {
            id: photoRow.id,
            objectKey,
            contentType: file.type,
            size: file.size,
          },
          { status: 201 },
        );
      },
    },
  },
});
