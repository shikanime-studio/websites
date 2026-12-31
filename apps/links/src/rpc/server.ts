import { LinksRpcs } from "@shikanime-studio/links-sdk/contract";
import { Database } from "@shikanime-studio/platform";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Layer } from "effect";
import { identity } from "../lib/auth";
import { services } from "../lib/services";
import { telemetry } from "../lib/telemetry";
import { openDatabase } from "../platform";
import { handlersLayer } from "./handlers";

/** Answers one RPC request, whether it came over the network or from a loader. */
export const handleRpc = (request: Request): Promise<Response> =>
  answerRpc(
    LinksRpcs,
    Layer.mergeAll(
      Layer.provide(
        handlersLayer,
        Layer.merge(services, Layer.sync(Database.Database, openDatabase)),
      ),
      identity.layer,
      telemetry,
    ),
    request,
  );
