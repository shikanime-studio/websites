import { Database } from "@shikanime-studio/platform";
import { createFileRoute } from "@tanstack/react-router";
import { Effect, Layer } from "effect";
import { Base64 } from "effect/encoding";
import { readPicture } from "../../lib/own-merch/pictures";
import { openDatabase } from "../../platform";

const database = Layer.sync(Database.Database, openDatabase);

/** For a day only, so that one that was taken down is soon gone everywhere. */
const headers = {
  "cache-control": "public, max-age=86400",
  "content-type": "image/jpeg",
  "x-content-type-options": "nosniff",
};

const answer = (id: string) =>
  readPicture(id).pipe(
    Effect.flatMap((content) =>
      content === null
        ? Effect.succeed(new Response(null, { status: 404 }))
        : Effect.fromResult(Base64.decode(content)).pipe(
            Effect.map((bytes) => new Response(bytes.slice(), { headers })),
            Effect.orDie,
          ),
    ),
    Effect.provide(database),
    Effect.runPromise,
  );

/** A picture of a piece of merch. */
export const Route = createFileRoute("/pictures/$id")({
  server: { handlers: { GET: ({ params }) => answer(params.id) } },
});
