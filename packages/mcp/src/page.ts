import type { Duration } from "effect";
import type { Answer, ToBridge, ToldTool, ToPage } from "./messages";
import type { Talk } from "./talk";
import { Effect, Schema, Stream } from "effect";
import { makeWebSocket } from "effect/socket/Socket";
import {
  ToBridgeSchema,
  ToldVersion,
  ToPageSchema,
  WireVersion,
} from "./messages";
import { isProven, makeNonce, prove } from "./pairing";
import { talk } from "./talk";

/** The page's end of the connection. */

/** Why a bridge that was reached does not go on with this page. */
export class TurnedAway extends Schema.TaggedError<TurnedAway>()("TurnedAway", {
  reason: Schema.Literals(["wrongCode", "otherVersion", "replaced"]),
}) {}

export interface Request {
  readonly tool: string;
  readonly input: unknown;
  readonly by: string;
}

type Unnumbered<A> = A extends unknown ? Omit<A, "id"> : never;
export type Reply = Unnumbered<Answer>;

/** What a page does for an assistant, whichever way one reaches it. */
export interface Serving<R> {
  /** Called once an assistant can ask. */
  readonly onOpen: Effect.Effect<void>;
  readonly answer: (request: Request) => Effect.Effect<Reply, never, R>;
  /** What it answers besides the tools that are known without it. */
  readonly tools: Stream.Stream<readonly ToldTool[]>;
}

export interface PageOptions<R> extends Serving<R> {
  readonly port: number;
  readonly code: string;
}

type WithBridge = Talk<ToPage, ToBridge>;

/** Says what it adds to the tools, now and after each change. */
const tellTools = (
  { send }: WithBridge,
  { tools }: Pick<Serving<never>, "tools">,
) =>
  tools.pipe(
    Stream.runForEach((all) => send({ _tag: "tools", tools: all })),
    Effect.ignore,
    Effect.forkScoped,
  );

/** Answers each call, until the other side has enough of this page. */
const answerCalls = Effect.fnUntraced(function* <R, E>(
  receive: Effect.Effect<ToPage, E>,
  { send }: WithBridge,
  { answer }: Pick<Serving<R>, "answer">,
) {
  while (true) {
    const message = yield* receive;
    if (message._tag === "replaced") {
      return yield* new TurnedAway({ reason: "replaced" });
    }
    if (message._tag !== "call") continue;
    const { id, tool, input, by } = message;
    // Side by side: a slow preview does not hold up a list.
    yield* answer({ tool, input, by }).pipe(
      Effect.flatMap((reply) => send({ ...reply, id })),
      Effect.ignore,
      Effect.forkScoped,
    );
  }
});

/** Answer what one bridge asks, for as long as it is there. */
export const servePage = Effect.fnUntraced(function* <R>({
  port,
  code,
  ...serving
}: PageOptions<R>) {
  const socket = yield* makeWebSocket(`ws://127.0.0.1:${port}`);
  const connection = yield* talk(socket, ToPageSchema, ToBridgeSchema);
  const { receive, send } = connection;

  const hello = yield* receive;
  if (hello._tag !== "hello" || hello.version > WireVersion) {
    return yield* new TurnedAway({ reason: "otherVersion" });
  }
  const nonces = { bridge: hello.nonce, page: yield* makeNonce };
  const proof = yield* prove(code, "page", nonces);
  yield* send({ _tag: "prove", nonce: nonces.page, proof });
  const welcome = yield* receive;
  if (
    welcome._tag !== "welcome" ||
    !(yield* isProven(code, "bridge", nonces, welcome.proof))
  ) {
    return yield* new TurnedAway({ reason: "wrongCode" });
  }

  yield* serving.onOpen;
  // An older bridge would not understand, and goes on with what it knows.
  if (hello.version >= ToldVersion) yield* tellTools(connection, serving);
  return yield* answerCalls(receive, connection, serving);
}, Effect.scoped);

export interface RoomPageOptions<R> extends Serving<R> {
  /** Where the room of the app is, `wss:` and all. */
  readonly url: string;
  /** How often the page says that it is there. */
  readonly beat: Duration.Input;
  /** After this without an answer, the room is gone. */
  readonly silence: Duration.Input;
}

/**
 * Answer what comes through the room of the app, for as long as it is there.
 * The app knows who asks for the room by their sign-in, so no code is needed.
 */
export const serveRoom = Effect.fnUntraced(function* <R>({
  url,
  beat,
  silence,
  ...serving
}: RoomPageOptions<R>) {
  const socket = yield* makeWebSocket(url);
  const connection = yield* talk(socket, ToPageSchema, ToBridgeSchema);
  const receive = Effect.timeout(connection.receive, silence);
  const beatOnce = connection.send({ _tag: "here" });
  yield* beatOnce;
  yield* receive;
  yield* serving.onOpen;
  yield* beatOnce.pipe(
    Effect.delay(beat),
    Effect.forever,
    Effect.ignore,
    Effect.forkScoped,
  );
  yield* tellTools(connection, serving);
  return yield* answerCalls(receive, connection, serving);
}, Effect.scoped);
