import type { WebSocketLike } from "effect/socket/Socket";
import { LiveRpcs } from "@shikanime-studio/sorties-sdk/live";
import { Clock, Deferred, Effect, Layer, Schedule } from "effect";
import { unixPathAddress } from "effect/net/NetAddress";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { fromWebSocket } from "effect/socket/Socket";
import { SocketServer } from "effect/socket/SocketServer";
import { liveAnswers, LiveSeat } from "./live-answers";
import { LiveRoom } from "./room";

/** The end of a socket that a Worker has. */
type ServerSocket = WebSocketLike & { readonly accept: () => void };

/**
 * How long a page can be silent. It says something every ten seconds, but only
 * once a minute while a phone shows something else.
 */
const SILENT_MS = 90_000;

/** What a browser says as it closes a socket, and a network that is lost not. */
const goodbyes: ReadonlySet<unknown> = new Set([1000, 1001, 1005]);

/** Ends once nothing was heard for too long. */
const silence = (socket: WebSocketLike) =>
  Effect.gen(function* () {
    let heardAt = yield* Clock.currentTimeMillis;
    const clock = yield* Clock.Clock;
    socket.addEventListener("message", () => {
      heardAt = clock.currentTimeMillisUnsafe();
    });
    const isSilent = Effect.map(
      Clock.currentTimeMillis,
      (now) => now - heardAt > SILENT_MS,
    );
    yield* Effect.repeat(isSilent, {
      schedule: Schedule.spaced("15 seconds"),
      until: (isOver) => isOver,
    });
  });

/**
 * Answers one page until its socket closes. Who leaves takes their position
 * along. Who loses their connection may be in a tunnel, so theirs stays until
 * it is too old to be shown.
 */
export const answerSocket = Effect.fnUntraced(function* (
  socket: ServerSocket,
  seat: LiveSeat["Service"],
) {
  const room = yield* LiveRoom;
  const over = yield* Deferred.make<void>();
  let isGoodbye = false;
  socket.addEventListener("close", ({ code }) => {
    isGoodbye = goodbyes.has(code);
  });
  // What comes before it is accepted waits, so nothing is said to nobody.
  const accept = Effect.sync(() => {
    socket.accept();
    return socket;
  });
  const page = yield* fromWebSocket(accept);
  const server = Layer.succeed(SocketServer, {
    address: unixPathAddress(seat.connection),
    run: (answer) =>
      answer(page).pipe(
        // The socket ends as it likes, and that is all there is to know.
        Effect.ignoreCause,
        Effect.ensuring(Deferred.succeed(over, undefined)),
        Effect.andThen(Effect.never),
      ),
  });
  const answering = RpcServer.layer(LiveRpcs).pipe(
    Layer.provide(liveAnswers),
    Layer.provide(Layer.succeed(LiveSeat, seat)),
    Layer.provide(RpcServer.layerProtocolSocketServer),
    Layer.provide(server),
    Layer.provide(RpcSerialization.layerJson),
  );
  yield* Effect.raceFirst(Deferred.await(over), silence(socket)).pipe(
    Effect.provide(answering),
    // Once nothing that was asked is still on its way.
    Effect.ensuring(
      Effect.suspend(() =>
        isGoodbye ? room.leave(seat.connection) : Effect.void,
      ),
    ),
  );
});
