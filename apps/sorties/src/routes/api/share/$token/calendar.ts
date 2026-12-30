import { hiddenFile } from "@shikanime-studio/design/search/page-tags";
import { createFileRoute } from "@tanstack/react-router";
import { eq } from "drizzle-orm";
import { identity } from "../../../../lib/auth";
import { SITE } from "../../../../lib/config";
import { standingOf } from "../../../../lib/database";
import { createD1Database } from "../../../../lib/db";
import { buildIcs, parseGuests } from "../../../../lib/sortie/sharing";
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
        if (!sortie.startsLocal) {
          return Response.json({ error: "No date yet" }, { status: 409 });
        }
        // Anyone with the link gets the date; the addresses of the people who
        // were invited are for those who take part.
        const viewer = await identity.userOf(request.headers);
        const isMember =
          viewer !== null && (await standingOf(db, sortie, viewer.id)) !== null;
        const url = `${SITE}/s/${sortie.shareToken}`;
        const ics = buildIcs(
          {
            title: sortie.title,
            details: sortie.description ?? sortie.characterNames ?? "",
            location: sortie.locationName ?? sortie.locationAddress ?? "",
            startsLocal: sortie.startsLocal,
            timeZone: sortie.timezone,
            durationMinutes: sortie.durationMinutes,
            guests: isMember ? parseGuests(sortie.guests) : [],
            url,
          },
          `sortie-${sortie.id}@sorties.shikanime.studio`,
        );
        return new Response(ics, {
          headers: {
            ...hiddenFile,
            "content-type": "text/calendar; charset=utf-8",
            "content-disposition": `attachment; filename="sortie-${sortie.shareToken}.ics"`,
            "cache-control": "private, max-age=60",
          },
        });
      },
    },
  },
});
