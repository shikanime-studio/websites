import type { Answer, ToldTool } from "./messages";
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

export interface PageOptions<R> {
  readonly port: number;
  readonly code: string;
  /** Called once the bridge has proven that it knows the code. */
  readonly onOpen: Effect.Effect<void>;
  readonly answer: (request: Request) => Effect.Effect<Reply, never, R>;
  /** What it answers besides the tools that every bridge knows. */
  readonly tools: Stream.Stream<readonly ToldTool[]>;
}

/** Answer what one bridge asks, for as long as it is there. */
export const servePage = Effect.fnUntraced(function* <R>({
  port,
  code,
  onOpen,
  answer,
  tools,
}: PageOptions<R>) {
  const socket = yield* makeWebSocket(`ws://127.0.0.1:${port}`);
  const { receive, send } = yield* talk(socket, ToPageSchema, ToBridgeSchema);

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
  yield* onOpen;
  // An older bridge would not understand, and goes on with what it knows.
  if (hello.version >= ToldVersion) {
    yield* tools.pipe(
      Stream.runForEach((all) => send({ _tag: "tools", tools: all })),
      Effect.ignore,
      Effect.forkScoped,
    );
  }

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
}, Effect.scoped);
