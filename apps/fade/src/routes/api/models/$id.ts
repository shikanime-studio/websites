import { Models } from "@shikanime-studio/people/model";
import { createFileRoute } from "@tanstack/react-router";

const Year = 365 * 24 * 60 * 60;

/**
 * Hands on the models that Fade needs, so that a browser asks nobody but Fade.
 * Only those in the list, which never change under one id.
 */
export const Route = createFileRoute("/api/models/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const model = Models.find(({ id }) => id === params.id);
        if (!model) return new Response(null, { status: 404 });
        // Kept at the edge, as it is the same for everyone.
        const cached = { cacheEverything: true, cacheTtl: Year };
        const answer = await fetch(model.source, { cf: cached });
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
