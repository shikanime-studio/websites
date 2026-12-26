import { createFileRoute } from "@tanstack/react-router";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { createD1Database } from "../../../../lib/db";
import { getSessionUser } from "../../../../lib/session";
import { standingOf } from "../../../../rpc/database";
import * as schema from "../../../../schema";

const locationSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  accuracy: z.number().finite().min(0).max(100_000).optional(),
});

export const Route = createFileRoute("/api/share/$token/location")({
  server: {
    handlers: {
      /** Upsert the caller's latest position for this shoot. */
      POST: async ({ request, params }) => {
        const user = await getSessionUser(request);
        if (!user) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        const db = createD1Database();
        const sortie = (
          await db
            .select()
            .from(schema.sorties)
            .where(eq(schema.sorties.shareToken, params.token))
            .limit(1)
        )[0];
        if (!sortie) {
          return Response.json({ error: "Not found" }, { status: 404 });
        }
        if (!(await standingOf(db, sortie, user.id))) {
          return Response.json({ error: "Not attending" }, { status: 403 });
        }
        let input: z.infer<typeof locationSchema>;
        try {
          input = locationSchema.parse(await request.json());
        } catch {
          return Response.json({ error: "Invalid body" }, { status: 400 });
        }
        await db
          .insert(schema.sortieLocations)
          .values({
            sortieId: sortie.id,
            userId: user.id,
            lat: input.lat,
            lng: input.lng,
            accuracy: input.accuracy ?? null,
            createdAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [
              schema.sortieLocations.sortieId,
              schema.sortieLocations.userId,
            ],
            set: {
              lat: input.lat,
              lng: input.lng,
              accuracy: input.accuracy ?? null,
              createdAt: new Date(),
            },
          });
        return Response.json({ ok: true });
      },
      /** Stop sharing: remove the caller's position entirely. */
      DELETE: async ({ request, params }) => {
        const user = await getSessionUser(request);
        if (!user) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }
        const db = createD1Database();
        const sortie = (
          await db
            .select({ id: schema.sorties.id })
            .from(schema.sorties)
            .where(eq(schema.sorties.shareToken, params.token))
            .limit(1)
        )[0];
        if (!sortie) {
          return Response.json({ error: "Not found" }, { status: 404 });
        }
        await db
          .delete(schema.sortieLocations)
          .where(
            and(
              eq(schema.sortieLocations.sortieId, sortie.id),
              eq(schema.sortieLocations.userId, user.id),
            ),
          );
        return Response.json({ ok: true });
      },
      /** Latest position per sharing attendee; public with the token. */
      GET: async ({ params }) => {
        const db = createD1Database();
        const sortie = (
          await db
            .select({ id: schema.sorties.id })
            .from(schema.sorties)
            .where(eq(schema.sorties.shareToken, params.token))
            .limit(1)
        )[0];
        if (!sortie) {
          return Response.json({ error: "Not found" }, { status: 404 });
        }
        const rows = await db
          .select({
            name: schema.users.name,
            lat: schema.sortieLocations.lat,
            lng: schema.sortieLocations.lng,
            accuracy: schema.sortieLocations.accuracy,
            updatedAt: schema.sortieLocations.createdAt,
          })
          .from(schema.sortieLocations)
          .innerJoin(
            schema.users,
            eq(schema.users.id, schema.sortieLocations.userId),
          )
          .where(eq(schema.sortieLocations.sortieId, sortie.id));
        return Response.json(
          {
            locations: rows.map((row) => ({
              ...row,
              updatedAt: row.updatedAt.toISOString(),
            })),
          },
          { headers: { "cache-control": "no-store" } },
        );
      },
    },
  },
});
