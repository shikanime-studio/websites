import { MaxFileBytes } from "@shikanime-studio/transfert-sdk/transfer";
import { createFileRoute } from "@tanstack/react-router";
import { Effect, Schema } from "effect";
import { identity } from "../../../../lib/auth";
import { fillDelivery } from "../../../../lib/delivery/delivery";
import { readId, readPosition } from "../../../../lib/inputs";
import { services } from "../../../../rpc/server";

const refuse = (status: number) => new Response(null, { status });

const readSize = Schema.decodeUnknownOption(
  Schema.FiniteFromString.check(
    Schema.isInt(),
    Schema.isBetween({ minimum: 1, maximum: MaxFileBytes }),
  ),
);

/** One file of a delivery, on its way to Transfert. */
export const Route = createFileRoute("/api/deliveries/$delivery/$position")({
  params: {
    parse: ({ delivery, position }: Record<string, string>) => ({
      delivery: readId(delivery),
      position: readPosition(position),
    }),
  },
  server: {
    handlers: {
      PUT: async ({
        request,
        params: { delivery, position },
      }: {
        request: Request;
        params: { delivery: string; position: number };
      }) => {
        const user = await identity.userOf(request.headers);
        if (!user) return refuse(401);
        const { body, headers } = request;
        const size = readSize(headers.get("content-length"));
        if (!body || size._tag === "None") return refuse(413);
        return fillDelivery(user.id, delivery, {
          position,
          size: size.value,
          body,
        }).pipe(
          Effect.as(refuse(204)),
          Effect.catchTags({
            NotAllowed: () => Effect.succeed(refuse(404)),
            NotConnected: () => Effect.succeed(refuse(403)),
            TransfertAway: (error) =>
              Effect.as(Effect.logError(error), refuse(502)),
          }),
          Effect.provide(services),
          Effect.runPromise,
        );
      },
    },
  },
});
