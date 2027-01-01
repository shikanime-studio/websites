import type { ToldTool } from "./messages";
import type { Answering } from "./server";
import { assistantPath } from "@shikanime-studio/sdk/assistants";
import { Effect, Option, Schema } from "effect";
import { McpProtocol, McpServer } from "effect/ai";
import { HttpRouter } from "effect/http";
import manifest from "../bundle/manifest.json";
import { apps } from "./apps";
import { instructionsOf, protocols, registrationsOf } from "./server";

/**
 * MCP over HTTP for a server that forgets everything between two requests.
 *
 * All versions of MCP but the last begin with a greeting, and count on the
 * server to remember it. This one greets itself before each request instead,
 * so an assistant is never told that its session is gone.
 */

const VersionHeader = "mcp-protocol-version";
const SessionHeader = "mcp-session-id";

/** What a request without a version means, as MCP says. */
const unsaid = McpProtocol.v2025_03_26.protocolVersion;

const withGreeting = new Set<string>(
  protocols
    .map(({ protocolVersion }) => protocolVersion)
    .filter((version) => version !== McpProtocol.v2026_07_28.protocolVersion),
);

const isGreeting = Schema.is(
  Schema.Struct({ method: Schema.Literal("initialize") }),
);
const readJson = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Unknown),
);

const greetingIn = (version: string, { url, headers }: Request) => {
  const greeting = new Headers(headers);
  greeting.delete(VersionHeader);
  return new Request(url, {
    method: "POST",
    headers: greeting,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 0,
      method: "initialize",
      params: {
        protocolVersion: version,
        capabilities: {},
        clientInfo: { name: "assistant", version: "1" },
      },
    }),
  });
};

interface OnceOptions extends Pick<Answering, "app" | "ask" | "by"> {
  /** Where the app is, for an assistant to send the user to. */
  readonly site: string;
  /** What the tab adds to the tools. */
  readonly told: readonly ToldTool[];
}

/** Said while no tab of the app is in reach. */
const howToReach = ({ app, site }: OnceOptions) =>
  `${apps[app].title} is not open. Ask the user to open ${site}${apps[app].settings}?section=assistant in a browser, signed in with the same account, and to switch on that assistants can reach it. The page has to stay open. Then try again.`;

const serverFor = (options: OnceOptions) =>
  Effect.acquireRelease(
    Effect.sync(() =>
      HttpRouter.toWebHandler(
        McpServer.layerHttp({
          name: `studio-${options.app}`,
          version: manifest.version,
          description: `${apps[options.app].title} of Shikanime Studio`,
          websiteUrl: manifest.homepage,
          instructions: instructionsOf(options.app),
          path: assistantPath,
          protocols,
          // Nobody is left to hear of a change once this is answered.
          allowSubscriptions: false,
          registrations: registrationsOf(
            { ...options, whenAway: howToReach(options) },
            options.told,
          ),
        }),
        { disableLogger: true },
      ),
    ),
    ({ dispose }) => Effect.promise(dispose),
  );

/** Whether this request needs a greeting before it, and in which version. */
const greetingNeeded = ({ headers }: Request, body: string) => {
  const version = headers.get(VersionHeader) ?? unsaid;
  const isFirst = Option.exists(readJson(body), isGreeting);
  return withGreeting.has(version) && !isFirst ? version : null;
};

/** Answers one request of an assistant, from the first byte to the last. */
export const answerOnce = Effect.fnUntraced(function* (
  request: Request,
  options: OnceOptions,
) {
  const { handler } = yield* serverFor(options);
  const body = yield* Effect.promise(() => request.text());
  const headers = new Headers(request.headers);
  headers.delete(SessionHeader);
  const greeted = greetingNeeded(request, body);
  if (greeted !== null) {
    const hello = yield* Effect.promise(() =>
      handler(greetingIn(greeted, request)),
    );
    yield* Effect.promise(() => hello.arrayBuffer());
    const session = hello.headers.get(SessionHeader);
    if (session) headers.set(SessionHeader, session);
    headers.set(VersionHeader, greeted);
  }
  const answer = yield* Effect.promise(() =>
    handler(new Request(request.url, { method: "POST", headers, body })),
  );
  // The server ends here, so what it still has to say is waited for.
  const said = yield* Effect.promise(() => answer.arrayBuffer());
  const shown = new Headers(answer.headers);
  shown.delete(SessionHeader);
  shown.set("cache-control", "no-store");
  return new Response(said.byteLength > 0 ? said : null, {
    status: answer.status,
    headers: shown,
  });
}, Effect.scoped);
