import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { TransfertRpcs } from "@shikanime-studio/transfert-sdk/contract";
import { Layer } from "effect";
import { identity } from "../lib/auth";
import { telemetry } from "../lib/telemetry";
import { Browser, handlersLayer } from "./handlers";

/** Answers one RPC request of a page of this app. */
export async function handleRpc(request: Request): Promise<Response> {
  const cookies: string[] = [];
  const browser = Layer.succeed(Browser, {
    headers: request.headers,
    keep: (cookie) => {
      cookies.push(cookie);
    },
  });
  const handlers = Layer.provide(handlersLayer, browser);
  const answer = await answerRpc(
    TransfertRpcs,
    Layer.mergeAll(handlers, identity.layer, telemetry),
    request,
  );
  // It is whole by now, so whoever keeps something has done it.
  const headers = new Headers(answer.headers);
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(answer.body, { status: answer.status, headers });
}
