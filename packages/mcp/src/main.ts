import type { SiteOfApp } from "./apps";
import type { BridgePolicy } from "./lib/policy";
import {
  NodeRuntime,
  NodeServices,
  NodeSocketServer,
  NodeStdio,
} from "@effect/platform-node";
import { Config, Effect, Layer, Logger, Option } from "effect";
import { McpServer } from "effect/ai";
import manifest from "../bundle/manifest.json";
import { appAt, sitesOf } from "./apps";
import { Bridge } from "./bridge";
import { loadCode } from "./code-file";
import { bridgePolicy } from "./lib/policy";
import { BridgePorts } from "./messages";
import { instructions, protocols, registrations } from "./server";

/** What an assistant app starts: MCP on stdio, and the apps over WebSockets. */

/** Whether the apps are those of the development servers on this computer. */
const isDevelopment = Config.Boolean("STUDIO_DEVELOPMENT").pipe(
  Config.withDefault(false),
);

interface ListenOptions extends Pick<BridgePolicy, "message"> {
  readonly siteOfApp: SiteOfApp;
}

const listenOn = (port: number, { siteOfApp, message }: ListenOptions) =>
  NodeSocketServer.makeWebSocket({
    host: "127.0.0.1",
    port,
    maxPayload: message,
    // A browser always says which site a connection comes from.
    verifyClient: (request: { origin: string }) =>
      appAt(request.origin, siteOfApp) !== undefined,
  });

const [firstPort, ...otherPorts] = BridgePorts;

const listen = (options: ListenOptions) =>
  otherPorts.reduce(
    (attempt, port) => Effect.catch(attempt, () => listenOn(port, options)),
    listenOn(firstPort, options),
  );

const acceptPages = (options: ListenOptions) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const bridge = yield* Bridge;
      const { run } = yield* listen(options);
      yield* run((socket) =>
        Effect.gen(function* () {
          const request = yield* Effect.serviceOption(
            NodeSocketServer.IncomingMessage,
          );
          const app = Option.match(request, {
            onNone: () => undefined,
            onSome: ({ headers }) => appAt(headers.origin, options.siteOfApp),
          });
          if (app) yield* bridge[app].attach(socket);
        }),
      ).pipe(Effect.forkScoped);
    }),
  );

const program = Layer.unwrap(
  Effect.gen(function* () {
    const code = yield* loadCode;
    const { message, ...patience } = yield* bridgePolicy;
    const siteOfApp = sitesOf(yield* isDevelopment);
    return McpServer.layerStdio({
      name: manifest.name,
      version: manifest.version,
      description: manifest.description,
      websiteUrl: manifest.homepage,
      instructions,
      protocols,
      registrations: registrations({ code, siteOfApp }),
    }).pipe(
      Layer.merge(acceptPages({ siteOfApp, message })),
      Layer.provide(Bridge.layer({ code, ...patience })),
    );
  }),
).pipe(
  Layer.provide([
    NodeStdio.layer,
    NodeServices.layer,
    // Stdout belongs to MCP.
    Layer.succeed(Logger.LogToStderr, true),
  ]),
);

NodeRuntime.runMain(Layer.launch(program));
