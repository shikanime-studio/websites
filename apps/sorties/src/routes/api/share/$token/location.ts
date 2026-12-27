import { createFileRoute } from "@tanstack/react-router";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { identity } from "../../../../lib/auth";
import { createD1Database } from "../../../../lib/db";
import { positionsOf, removePosition } from "../../../../lib/sortie/positions";
import { standingOf } from "../../../../rpc/database";
import * as schema from "../../../../schema";

const locationSchema = z.object({
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
  accuracy: z.number().finite().min(0).max(100_000).optional(),
});

/** What a page sends as it closes, when it can only send a POST. */
const stopSchema = z.object({ stop: z.literal(true) });

export const Route = createFileRoute("/api/share/$token/location")({
  server: {
    handlers: {
      /** Upsert the caller's latest position for this shoot. */
      POST: async ({ request, params }) => {
        const user = await identity.userOf(request.headers);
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
        const body: unknown = await request.json().catch(() => null);
        if (stopSchema.safeParse(body).success) {
          await removePosition(db, sortie.id, user.id);
          return Response.json({ ok: true });
        }
        if (!(await standingOf(db, sortie, user.id))) {
          return Response.json({ error: "Not attending" }, { status: 403 });
        }
        const parsed = locationSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json({ error: "Invalid body" }, { status: 400 });
        }
        const input = parsed.data;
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
        const user = await identity.userOf(request.headers);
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
        await removePosition(db, sortie.id, user.id);
        return Response.json({ ok: true });
      },
      /** Where people are now; public with the token. */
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
        const rows = await positionsOf(db, sortie.id, new Date());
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
