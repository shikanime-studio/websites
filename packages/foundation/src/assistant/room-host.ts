import type { RoomSocket } from "@shikanime-studio/mcp/room";
import type { AssistantApp } from "@shikanime-studio/sdk/assistants";
import type { Duration, Layer } from "effect";
import { hereText, ToldToolSchema } from "@shikanime-studio/mcp";
import { answerOnce } from "@shikanime-studio/mcp/once";
import { makeRoom } from "@shikanime-studio/mcp/room";
import { assistantHeader } from "@shikanime-studio/sdk/assistants";
import { Effect, Option, Schema } from "effect";
import { usualAnswer, usualNameLength } from "../usual";

/**
 * The room of one person, where assistants and the open tab of an app meet, as
 * a Durable Object of Cloudflare holds it. The app has the class, as only it
 * may name its host, and hands each of its calls to this.
 *
 * It sleeps while nobody asks, as a room that is awake all day would use most
 * of what the free plan gives to all apps together. The platform holds the
 * socket meanwhile, and answers its heartbeat.
 */

interface HostSocket extends RoomSocket {
  readonly readyState: number;
}

/** What is used of the storage of a Durable Object. */
interface HostStorage {
  readonly get: (key: string) => Promise<unknown>;
  readonly put: (key: string, value: unknown) => Promise<void>;
}

/** What is used of the state of a Durable Object, which is a class there. */
export declare abstract class HostState {
  abstract readonly storage: HostStorage;
  abstract acceptWebSocket(socket: HostSocket): void;
  abstract getWebSockets(): HostSocket[];
  abstract setWebSocketAutoResponse(answer?: object): void;
}

/** Cloudflare has these besides what every server has. */
declare const WebSocketPair: new () => {
  readonly 0: HostSocket;
  readonly 1: HostSocket;
};
declare const WebSocketRequestResponsePair: new (
  request: string,
  response: string,
) => object;

export interface RoomHostOptions {
  readonly app: AssistantApp;
  readonly site: string;
  readonly telemetry: Layer.Layer<never>;
  /** How long the tab may take to answer. */
  readonly patience?: Duration.Input;
  /** How long the name of an assistant may be. */
  readonly nameLength?: number;
}

/** A socket that is open, in the numbers of the platform. */
const Open = 1;
const ToldKey = "told-tools";

/** Who asks, in the words of our own program. */
const callerOf = ({ headers }: Request, nameLength = usualNameLength) => {
  const Name = Schema.StringFromUriComponent.check(
    Schema.isMaxLength(nameLength),
  );
  const name = headers.get(assistantHeader);
  return Option.getOrNull(Schema.decodeUnknownOption(Name)(name));
};
const readTold = Schema.decodeUnknownOption(Schema.Array(ToldToolSchema));

/** What a Durable Object does with each of its calls. */
export interface RoomHost {
  readonly fetch: (request: Request) => Promise<Response>;
  readonly hear: (
    socket: HostSocket,
    data: ArrayBuffer | string,
  ) => Promise<void>;
  readonly leave: (socket: HostSocket) => Promise<void>;
}

export function hostRoom(
  state: HostState,
  { app, site, telemetry, patience = usualAnswer, nameLength }: RoomHostOptions,
): RoomHost {
  const run = <A>(effect: Effect.Effect<A>) =>
    Effect.runPromise(Effect.provide(effect, telemetry));
  const room = makeRoom<HostSocket>({
    app,
    wait: patience,
    tabs: () =>
      state.getWebSockets().filter(({ readyState }) => readyState === Open),
    onTold: (tools) =>
      Effect.tryPromise(() => state.storage.put(ToldKey, tools)).pipe(
        // The tools that every version of the app has are there all the same.
        Effect.catch((error) =>
          Effect.logWarning("The tools of a tab were not kept", error),
        ),
      ),
  });
  state.setWebSocketAutoResponse(
    new WebSocketRequestResponsePair(hereText, hereText),
  );

  const letIn = Effect.gen(function* () {
    const { 0: page, 1: socket } = new WebSocketPair();
    state.acceptWebSocket(socket);
    yield* room.join(socket);
    const init: object = { status: 101, webSocket: page };
    return new Response(null, init);
  });

  const answer = Effect.fnUntraced(function* (request: Request) {
    const told = yield* Effect.promise(() => state.storage.get(ToldKey));
    const by = callerOf(request, nameLength);
    return yield* answerOnce(request, {
      ...{ app, site, ask: room.ask },
      told: Option.getOrElse(readTold(told), () => []),
      ...(by && { by }),
    });
  });

  return {
    fetch: (request) =>
      run(request.headers.has("upgrade") ? letIn : answer(request)),
    hear: (socket, data) =>
      typeof data === "string"
        ? run(room.hear(socket, data))
        : Promise.resolve(),
    leave: (socket) => run(room.leave(socket)),
  };
}
