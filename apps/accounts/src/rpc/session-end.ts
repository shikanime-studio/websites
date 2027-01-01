import { SessionEndRpcs } from "@shikanime-studio/accounts-sdk/session-end";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Effect, Layer } from "effect";
import { createAuth } from "../lib/auth";
import { telemetry } from "../lib/telemetry";

const handlers = SessionEndRpcs.toLayer({
  endSession: ({ session }) =>
    Effect.promise(async () => {
      await createAuth().api.endSession({ body: { session } });
    }),
});

/** Answers the server of an app that someone signs out of. */
export const handleSessionEnd = (request: Request): Promise<Response> =>
  answerRpc(SessionEndRpcs, Layer.merge(handlers, telemetry), request);
