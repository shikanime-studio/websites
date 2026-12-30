import * as Model from "@shikanime-studio/people/model";
import { createFileRoute } from "@tanstack/react-router";
import { Option } from "effect";

const Year = 365 * 24 * 60 * 60;

/**
 * Hands on the models that Fade needs, so that a browser asks nobody but Fade.
 * Only those in the list, which never change under one id.
 */
export const Route = createFileRoute("/api/models/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const model = Model.find(params.id);
        if (Option.isNone(model)) return new Response(null, { status: 404 });
        // Kept at the edge, as it is the same for everyone.
        const cached = { cacheEverything: true, cacheTtl: Year };
        const answer = await fetch(model.value.source, { cf: cached });
        if (!answer.ok) return new Response(null, { status: 502 });
        return new Response(answer.body, {
          headers: {
            "cache-control": `public, max-age=${Year}, immutable`,
            "content-type": "application/octet-stream",
          },
        });
      },
    },
  },
});
