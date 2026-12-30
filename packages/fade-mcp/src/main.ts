import {
  NodeRuntime,
  NodeServices,
  NodeSocketServer,
  NodeStdio,
} from "@effect/platform-node";
import { Config, Effect, Layer, Logger } from "effect";
import { McpServer } from "effect/ai";
import { SocketServer } from "effect/socket/SocketServer";
import manifest from "../bundle/manifest.json";
import { Bridge } from "./bridge";
import { loadCode } from "./code-file";
import { BridgePorts } from "./messages";
import { FadeUrl, instructions, protocols, registrations } from "./server";

/** What an assistant app starts: MCP on stdio, and Fade over a WebSocket. */

/** Another address of Fade, while working on it. */
const fadeOrigin = Config.String("FADE_ORIGIN").pipe(
  Config.withDefault(FadeUrl),
);

const listenOn = (origin: string, port: number) =>
  NodeSocketServer.makeWebSocket({
    host: "127.0.0.1",
    port,
    maxPayload: 32 * 1024 * 1024,
    // A browser always says which site a connection comes from.
    verifyClient: (request: { origin: string }) => request.origin === origin,
  });

const [firstPort, ...otherPorts] = BridgePorts;

const listen = Effect.flatMap(fadeOrigin, (origin) =>
  otherPorts.reduce(
    (attempt, port) => Effect.catch(attempt, () => listenOn(origin, port)),
    listenOn(origin, firstPort),
  ),
);

const acceptPages = Layer.effectDiscard(
  Effect.gen(function* () {
    const { run } = yield* SocketServer;
    const { attach } = yield* Bridge;
    yield* Effect.forkScoped(run(attach));
  }),
).pipe(Layer.provide(Layer.effect(SocketServer, listen)));

const program = Layer.unwrap(
  Effect.map(loadCode, (code) =>
    McpServer.layerStdio({
      name: manifest.name,
      version: manifest.version,
      description: manifest.description,
      websiteUrl: manifest.homepage,
      instructions,
      protocols,
      registrations: registrations(code),
    }).pipe(Layer.merge(acceptPages), Layer.provide(Bridge.layer(code))),
  ),
).pipe(
  Layer.provide([
    NodeStdio.layer,
    NodeServices.layer,
    // Stdout belongs to MCP.
    Layer.succeed(Logger.LogToStderr, true),
  ]),
);

NodeRuntime.runMain(Layer.launch(program));
