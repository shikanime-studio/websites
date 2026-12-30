import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { identity } from "../../../../lib/auth";
import { createD1Database } from "../../../../lib/db";
import { readId } from "../../../../lib/inputs";
import { sortieNews } from "../../../../lib/news/news";
import { tell } from "../../../../lib/news/tell";
import { isFirstDelivery } from "../../../../lib/sortie/moment";
import {
  givePhotoRoomBack,
  takePhotoRoom,
} from "../../../../lib/sortie/photo-store";
import { photoFault, photoObjectKey } from "../../../../lib/sortie/sortie";
import * as schema from "../../../../schema";

const refuse = (status: number, error: string) =>
  Response.json({ error }, { status });

export const Route = createFileRoute("/api/sorties/$id/photos")({
  params: {
    parse: ({ id }: Record<string, string>) => ({
      id: readId(id),
    }),
  },
  server: {
    handlers: {
      POST: async ({
        request,
        params,
      }: {
        request: Request;
        params: { id: string };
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
        if (!sortie || sortie.ledBy !== user.id) {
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
        const photoId = crypto.randomUUID();
        const objectKey = photoObjectKey(sortie.id, photoId, file.type);
        const room = await takePhotoRoom(db, {
          id: photoId,
          sortieId: sortie.id,
          objectKey,
          contentType: file.type,
          sizeBytes: file.size,
          uploadedBy: user.id,
          createdAt: now,
        });
        if (room !== null) {
          return Response.json(
            { error: "No room left", room },
            { status: 507 },
          );
        }
        try {
          await env.PHOTOS.put(objectKey, file.stream(), {
            httpMetadata: { contentType: file.type },
          });
        } catch (cause) {
          await givePhotoRoomBack(db, photoId);
          throw cause;
        }

        const deliveryReady = isFirstDelivery(sortie, now.getTime());
        if (deliveryReady) {
          await db
            .update(schema.sorties)
            .set({ deliveryReadyAt: now, updatedAt: now })
            .where(eq(schema.sorties.id, sortie.id));
        }
        if (sortie.requestedBy !== user.id) {
          const kind = deliveryReady ? "photos_ready" : "photos_added";
          tell([sortie.requestedBy], sortieNews(kind, sortie));
        }

        return Response.json(
          {
            id: photoId,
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
