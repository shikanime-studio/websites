/* eslint-disable unicorn/throw-new-error -- these declare classes, nothing is thrown */
import type { SocketError, WebSocketConstructor } from "effect/socket/Socket";
import type { Answer } from "./messages";
import type { NotUnderstood } from "./talk";
import { Effect, Schema } from "effect";
import { makeWebSocket } from "effect/socket/Socket";
import { ToBridgeSchema, ToPageSchema, WireVersion } from "./messages";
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
}

/** Answer what one bridge asks, for as long as it is there. */
export const servePage = Effect.fnUntraced(function* <R>({
  port,
  code,
  onOpen,
  answer,
}: PageOptions<R>) {
  const socket = yield* makeWebSocket(`ws://127.0.0.1:${port}`);
  const { receive, send } = yield* talk(socket, ToPageSchema, ToBridgeSchema);

  const hello = yield* receive;
  if (hello._tag !== "hello" || hello.version !== WireVersion) {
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

  while (true) {
    const message = yield* receive;
    if (message._tag === "replaced") {
      return yield* new TurnedAway({ reason: "replaced" });
    }
    if (message._tag !== "call") continue;
    const { id, tool, input, by } = message;
    // Side by side: a slow preview does not hold up a list.
    yield* answer({ tool, input, by }).pipe(
      Effect.flatMap((reply) => send({ ...reply, id } as Answer)),
      Effect.ignore,
      Effect.forkScoped,
    );
  }
}, Effect.scoped) as <R>(
  options: PageOptions<R>,
) => Effect.Effect<
  never,
  TurnedAway | SocketError | NotUnderstood,
  R | WebSocketConstructor
>;
