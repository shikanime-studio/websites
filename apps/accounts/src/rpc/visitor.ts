import { VisitorRpcs } from "@shikanime-studio/accounts-sdk/visitor";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Visitor } from "@shikanime-studio/sdk/session";
import { Effect, Layer } from "effect";
import { createAuth, identity } from "../lib/auth";
import { telemetry } from "../lib/telemetry";

const handlers = VisitorRpcs.toLayer({
  whoIsHere: () => Visitor,
  // The cookie stays in the browser, and says nothing without its session.
  signOut: (_, { headers }) =>
    Effect.promise(async () => {
      await createAuth().api.signOut({
        headers: new Headers(Object.entries(headers)),
      });
    }),
});

/** Answers the studio's site about who is signed in to Accounts. */
export const handleVisitor = (request: Request): Promise<Response> =>
  answerRpc(
    VisitorRpcs,
    Layer.mergeAll(handlers, identity.layer, telemetry),
    request,
  );
