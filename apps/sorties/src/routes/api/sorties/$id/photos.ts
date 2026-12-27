import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { identity } from "../../../../lib/auth";
import { createD1Database } from "../../../../lib/db";
import { photoFault, photoObjectKey } from "../../../../lib/sortie/sortie";
import * as schema from "../../../../schema";

const refuse = (status: number, error: string) =>
  Response.json({ error }, { status });

/** What to tell the client. */
const notices = {
  photos_ready: {
    title: "Photos ready",
    text: "your photos are ready to download",
  },
  photos_added: { title: "New photos", text: "new photos were added" },
};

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
          return refuse(401, "Unauthorized");
        }
        const db = createD1Database();
        const rows = await db
          .select()
          .from(schema.sorties)
          .where(eq(schema.sorties.id, params.id))
          .limit(1);
        const sortie = rows[0];
        if (!sortie || sortie.photographerId !== user.id) {
          return refuse(404, "Not found");
        }

        const form = await request.formData();
        const file = form.get("file");
        if (!(file instanceof File)) {
          return refuse(400, "Missing file");
        }
        const fault = photoFault(file);
        if (fault !== null) return refuse(400, fault);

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
          return refuse(500, "Failed to record photo");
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
          const type = deliveryReady ? "photos_ready" : "photos_added";
          const { title, text } = notices[type];
          await db.insert(schema.notifications).values({
            userId: sortie.clientId,
            type,
            title,
            message: `${sortie.title}: ${text}`,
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
