/* eslint-disable unicorn/throw-new-error -- these declare classes, nothing is thrown */
import type { Scope } from "effect";
import type { Socket, SocketError } from "effect/socket/Socket";
import { Effect, Schema } from "effect";

/** The other side said something that no version of this one understands. */
export class NotUnderstood extends Schema.TaggedError<NotUnderstood>()(
  "NotUnderstood",
  { cause: Schema.Defect() },
) {}

export interface Talk<In, Out> {
  readonly receive: Effect.Effect<In, SocketError | NotUnderstood>;
  readonly send: (message: Out) => Effect.Effect<void, SocketError>;
}

/** A connection that carries one kind of message each way, until it closes. */
export const talk = Effect.fnUntraced(function* <In, Out>(
  socket: Socket,
  incoming: Schema.Codec<In, unknown>,
  outgoing: Schema.Codec<Out, unknown>,
): Effect.fn.Return<Talk<In, Out>, SocketError, Scope.Scope> {
  const { pull } = yield* socket.reader;
  const { write } = yield* socket.writer;
  const decode = Schema.decodeUnknownEffect(Schema.fromJsonString(incoming));
  const encode = Schema.encodeSync(Schema.fromJsonString(outgoing));
  const waiting: Array<Uint8Array | string> = [];

  return {
    receive: Effect.gen(function* () {
      if (waiting.length === 0) waiting.push(...(yield* pull));
      const frame = waiting.shift()!;
      const text =
        typeof frame === "string" ? frame : new TextDecoder().decode(frame);
      return yield* decode(text).pipe(
        Effect.mapError((cause) => new NotUnderstood({ cause })),
      );
    }),
    send: (message) => write(encode(message)),
  };
});
