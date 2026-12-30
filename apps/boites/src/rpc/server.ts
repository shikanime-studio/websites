import type { Store } from "../lib/store";
import {
  BoxAccess,
  BoxCaller,
  layerBoxSerialization,
  RpcPath,
} from "@shikanime-studio/boites-sdk/boxes";
import { BoitesRpcs } from "@shikanime-studio/boites-sdk/contract";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Denied, Unavailable } from "@shikanime-studio/vfs";
import { PartSize } from "@shikanime-studio/vfs/server";
import { Effect, Layer } from "effect";
import { handlersOf } from "./handlers";

export interface BoitesOptions extends Store {
  /** Which app asks, and for whom if anyone. Null for what Accounts did not sign. */
  readonly callerOf: (
    headers: Headers,
  ) => Promise<(typeof BoxCaller)["Service"] | null>;
  /** The sites whose pages may ask. */
  readonly pages: readonly string[];
  /** Where its logs and traces go. */
  readonly telemetry?: Layer.Layer<never>;
}

/** The largest call: a part of a file, and what is said about it. */
const Largest = PartSize + 64 * 1024;

const accessOf = ({ callerOf }: BoitesOptions) =>
  Layer.succeed(BoxAccess, (call, { headers }) =>
    Effect.gen(function* () {
      const caller = yield* Effect.tryPromise({
        try: () => callerOf(new Headers(headers)),
        catch: () => new Unavailable({ message: "Accounts did not answer." }),
      });
      if (!caller) return yield* new Denied();
      return yield* Effect.provideService(call, BoxCaller, caller);
    }),
  );

/**
 * One call of an app, from its server or from its page, or of a page of Boites.
 * `callerOf` says who asks.
 */
export async function handleRpc(
  request: Request,
  options: BoitesOptions,
): Promise<Response> {
  const origin = request.headers.get("origin");
  const isKnown = origin !== null && options.pages.includes(origin);
  if (origin !== null && !isKnown) return new Response(null, { status: 403 });

  const headers = new Headers({
    "cache-control": "private, no-store",
    vary: "origin",
    "x-content-type-options": "nosniff",
  });
  if (isKnown) headers.set("access-control-allow-origin", origin);
  const refuse = (status: number) => new Response(null, { status, headers });

  // The client of an RPC group adds a slash to its address.
  const { pathname } = new URL(request.url);
  if (pathname !== RpcPath && pathname !== `${RpcPath}/`) return refuse(404);
  if (request.method === "OPTIONS") {
    headers.set("access-control-allow-methods", "POST");
    headers.set("access-control-allow-headers", "authorization, content-type");
    headers.set("access-control-max-age", "7200");
    return refuse(204);
  }
  if (request.method !== "POST") return refuse(405);
  if (Number(request.headers.get("content-length")) > Largest) {
    return refuse(413);
  }

  const answer = await answerRpc(
    BoitesRpcs,
    Layer.mergeAll(
      handlersOf(options),
      accessOf(options),
      options.telemetry ?? Layer.empty,
    ),
    request,
    layerBoxSerialization,
  );
  for (const [name, value] of answer.headers) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return new Response(answer.body, { status: answer.status, headers });
}
