import type { SiteOfApp } from "./apps";
import type { BridgePolicy } from "./lib/policy";
import {
  NodeRuntime,
  NodeServices,
  NodeSocketServer,
  NodeStdio,
} from "@effect/platform-node";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Config, Effect, Layer, Logger, Option } from "effect";
import { McpServer } from "effect/ai";
import manifest from "../bundle/manifest.json";
import { appAt, sitesOf } from "./apps";
import { Bridge } from "./bridge";
import { howToConnect } from "./connecting";
import { bridgePolicy } from "./lib/policy";
import { LocalKey } from "./local-key";
import { BridgePorts } from "./messages";
import { askOnline } from "./online";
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

/** What goes on between the assistant and the apps, once it is known who. */
const serve = ({ siteOfApp, ...policy }: BridgePolicy & ListenOptions) =>
  Effect.gen(function* () {
    const key = yield* LocalKey;
    const bridges = yield* Bridge;
    return McpServer.layerStdio({
      name: manifest.name,
      version: manifest.version,
      description: manifest.description,
      websiteUrl: manifest.homepage,
      instructions,
      protocols,
      registrations: registrations(howToConnect(siteOfApp, key, bridges)),
    }).pipe(Layer.merge(acceptPages({ siteOfApp, ...policy })));
  });

/** The open tabs, on this computer first and online otherwise. */
const bridgeOf = ({ siteOfApp, ...policy }: BridgePolicy & ListenOptions) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const { kept, token } = yield* LocalKey;
      const ask = askOnline({ ...policy, siteOfApp, token });
      return Bridge.layer({ ...policy, key: kept, elsewhere: ask });
    }),
  );

const program = Layer.unwrap(
  Effect.gen(function* () {
    const policy = yield* bridgePolicy;
    const isLocal = yield* isDevelopment;
    const siteOfApp = sitesOf(isLocal);
    const accountsSite = siteOf("accounts", undefined, isLocal);
    return Layer.unwrap(serve({ ...policy, siteOfApp })).pipe(
      Layer.provide(bridgeOf({ ...policy, siteOfApp })),
      Layer.provide(LocalKey.layer({ ...policy, accountsSite })),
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
