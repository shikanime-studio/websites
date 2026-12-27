import { createFileRoute } from "@tanstack/react-router";
import { eq } from "drizzle-orm";
import { SITE } from "../../../../lib/config";
import { createD1Database } from "../../../../lib/db";
import { getSessionUser } from "../../../../lib/session";
import { buildIcs, parseInvitees } from "../../../../lib/sortie/sharing";
import { standingOf } from "../../../../rpc/database";
import * as schema from "../../../../schema";

export const Route = createFileRoute("/api/share/$token/calendar")({
  server: {
    handlers: {
      GET: async ({
        request,
        params,
      }: {
        request: Request;
        params: { token: string };
      }) => {
        const db = createD1Database();
        const rows = await db
          .select()
          .from(schema.sorties)
          .where(eq(schema.sorties.shareToken, params.token))
          .limit(1);
        const sortie = rows[0];
        if (!sortie) {
          return Response.json({ error: "Not found" }, { status: 404 });
        }
        if (!sortie.shootingDate) {
          return Response.json({ error: "No date yet" }, { status: 409 });
        }
        // Anyone with the link gets the date; the addresses of the people who
        // were invited are for those who take part.
        const viewer = await getSessionUser(request);
        const isMember =
          viewer !== null &&
          (await standingOf(db, sortie, viewer.id)) !== null;
        const url = `${SITE}/s/${sortie.shareToken}`;
        const ics = buildIcs(
          {
            title: sortie.title,
            details: sortie.description || sortie.characterName,
            location: sortie.locationName || sortie.locationQuery,
            shootingDate: sortie.shootingDate,
            timeZone: sortie.timezone,
            durationMinutes: sortie.durationMinutes,
            invitees: isMember ? parseInvitees(sortie.invitees) : [],
            url,
          },
          `sortie-${String(sortie.id)}@sorties.shikanime.studio`,
        );
        return new Response(ics, {
          headers: {
            "content-type": "text/calendar; charset=utf-8",
            "content-disposition": `attachment; filename="sortie-${sortie.shareToken}.ics"`,
            "cache-control": "private, max-age=60",
          },
        });
      },
    },
  },
});
