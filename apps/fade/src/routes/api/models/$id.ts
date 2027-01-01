import * as Model from "@shikanime-studio/people/model";
import { createFileRoute } from "@tanstack/react-router";
import { Duration, Effect, Option } from "effect";
import { decided } from "../../../lib/decided";
import { modelsPolicy } from "../../../lib/policy";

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
        const { modelsFor } = await Effect.runPromise(decided(modelsPolicy));
        const seconds = Math.floor(Duration.toSeconds(modelsFor));
        // Kept at the edge, as it is the same for everyone.
        const cached = { cacheEverything: true, cacheTtl: seconds };
        const answer = await fetch(model.value.source, { cf: cached });
        if (!answer.ok) return new Response(null, { status: 502 });
        return new Response(answer.body, {
          headers: {
            "cache-control": `public, max-age=${seconds}, immutable`,
            "content-type": "application/octet-stream",
          },
        });
      },
    },
  },
});
