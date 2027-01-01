import type { AssistantApp } from "@shikanime-studio/sdk/assistants";
import type { TokenKeys } from "@shikanime-studio/sdk/signed-token";
import type { Layer } from "effect";
import {
  assistantAddress,
  assistantHeader,
  assistantNamed,
  assistantPath,
  assistantScopes,
  programsClient,
} from "@shikanime-studio/sdk/assistants";
import { assistantsOf } from "@shikanime-studio/sdk/caller";
import { refusalOfSocket } from "@shikanime-studio/std/web-socket";
import { Effect } from "effect";
import { roomPath } from "./room-address";

/**
 * How an app answers assistants elsewhere, such as Claude on the web: it finds
 * out who one comes for, and brings it to the room of that person. Their open
 * tab is in the same room, and does what is asked.
 */

export interface AssistantsOptions {
  readonly app: AssistantApp;
  readonly accountsSite: string;
  readonly site: string;
  /** The keys of Accounts, for Accounts itself: it can't call its address. */
  readonly keys?: TokenKeys;
  /** Who is signed in to this app, by their id in Accounts. */
  readonly personOf: (headers: Headers) => Promise<string | null>;
  /** The room of a person, by their id in Accounts. */
  readonly roomOf: (person: string) => {
    readonly fetch: (request: Request) => Promise<Response>;
  };
  readonly telemetry: Layer.Layer<never>;
}

/** Where an assistant reads how to sign in, as MCP says. */
const describedAt = `/.well-known/oauth-protected-resource`;

/** What an assistant asks for. The second lets it stay, over asking again. */
const scopesFor = ({ app }: AssistantsOptions) => [
  assistantScopes[app],
  "offline_access",
];

/** What an assistant reads before it signs in. It is the same for everyone. */
const describe = (options: AssistantsOptions) =>
  Response.json(
    {
      resource: assistantAddress(options.site),
      authorization_servers: [`${options.accountsSite}/api/auth`],
      scopes_supported: scopesFor(options),
      bearer_methods_supported: ["header"],
    },
    { headers: { "access-control-allow-origin": "*" } },
  );

const signInFirst = (options: AssistantsOptions) =>
  new Response(null, {
    status: 401,
    headers: {
      "www-authenticate": `Bearer resource_metadata="${options.site}${describedAt}${assistantPath}", scope="${scopesFor(options).join(" ")}"`,
    },
  });

/** Passes a question on, once it is clear who it is for. */
const answerAssistant = (request: Request, options: AssistantsOptions) =>
  Effect.gen(function* () {
    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { allow: "POST" } });
    }
    const caller = yield* assistantsOf(options)(request.headers);
    if (!caller) return signInFirst(options);
    const headers = new Headers(request.headers);
    // The room has no use for what lets one in.
    headers.delete("authorization");
    headers.delete("cookie");
    // Only a program of ours may say for whom it asks.
    if (caller.app !== programsClient) {
      const name = assistantNamed(caller.app) ?? "";
      headers.set(assistantHeader, encodeURIComponent(name));
    }
    const passed = new Request(request, { headers });
    return yield* Effect.promise(() =>
      options.roomOf(caller.subject).fetch(passed),
    );
  }).pipe(
    Effect.catchTag("AppAway", (error) =>
      Effect.as(
        Effect.logError("Accounts gave no keys for an assistant", error),
        new Response(null, { status: 503 }),
      ),
    ),
    Effect.provide(options.telemetry),
    Effect.runPromise,
  );

/** Brings the tab of who is signed in to their room. */
async function letTabIn(
  request: Request,
  { personOf, roomOf }: AssistantsOptions,
): Promise<Response> {
  const refusal = refusalOfSocket(request);
  if (refusal) return refusal;
  const person = await personOf(request.headers);
  return person === null
    ? new Response("Not signed in", { status: 401 })
    : roomOf(person).fetch(request);
}

/** Answers what has to do with assistants, and gives null for all else. */
export async function answerAssistants(
  request: Request,
  options: AssistantsOptions,
): Promise<Response | null> {
  switch (new URL(request.url).pathname) {
    case assistantPath:
      return answerAssistant(request, options);
    case roomPath:
      return letTabIn(request, options);
    // An assistant that was not told where to read looks at both.
    case describedAt:
    case `${describedAt}${assistantPath}`:
      return describe(options);
    default:
      return null;
  }
}
