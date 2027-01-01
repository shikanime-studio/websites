import type { WebSocketLike } from "effect/socket/Socket";
import type { Dialing } from "../usual";
import type { Vfs } from "../vfs";
import type { DataChannel } from "./channel";
import { Deferred, Effect, Exit, Scope } from "effect";
import { usualDialing } from "../usual";
import { answerDevice } from "./answer";
import { socketOf } from "./channel";
import { DeviceUnreachable } from "./contract";

/**
 * A connection between two browsers, by WebRTC. The one that asks makes an
 * offer, the other one answers it, and somebody else takes both across. From
 * then on they talk without anyone in between, and encrypted.
 */

/** Tells a browser how it is seen from outside. It is free, and sees no file. */
const iceServers = [{ urls: "stun:stun.cloudflare.com:3478" }];

const connection = Effect.acquireRelease(
  Effect.sync(() => new RTCPeerConnection({ iceServers })),
  (peer) => Effect.sync(() => peer.close()),
);

/** Ends with the first `event` after which `isSo`, or at once if it is so. */
const until = (
  target: EventTarget,
  event: string,
  isSo: () => boolean,
): Effect.Effect<void> =>
  Effect.callback<void>((resume) => {
    const look = () => {
      if (isSo()) resume(Effect.void);
    };
    target.addEventListener(event, look);
    look();
    return Effect.sync(() => target.removeEventListener(event, look));
  });

/** What this side says of itself, with all the ways to it that were found. */
const described = Effect.fnUntraced(function* (
  peer: RTCPeerConnection,
  { look }: Pick<Dialing, "look">,
) {
  yield* Effect.promise(() => peer.setLocalDescription());
  yield* until(
    peer,
    "icegatheringstatechange",
    () => peer.iceGatheringState === "complete",
  ).pipe(Effect.timeoutOption(look));
  const said = peer.localDescription;
  return said ? said.sdp : yield* Effect.die("Nothing to say");
});

const failed = (peer: RTCPeerConnection) =>
  until(
    peer,
    "connectionstatechange",
    () =>
      peer.connectionState === "failed" || peer.connectionState === "closed",
  );

/** Connects to a device. `ring` takes the offer there, and gives its answer. */
export const dialDevice = Effect.fnUntraced(function* <E>(
  ring: (offer: string) => Effect.Effect<string, E>,
  dialing: Dialing = usualDialing,
) {
  const peer = yield* connection;
  const channel = peer.createDataChannel("files");
  const sdp = yield* ring(yield* described(peer, dialing));
  yield* Effect.tryPromise({
    try: () => peer.setRemoteDescription({ type: "answer", sdp }),
    catch: () => new DeviceUnreachable(),
  });
  yield* until(channel, "open", () => channel.readyState === "open").pipe(
    Effect.raceFirst(
      Effect.andThen(failed(peer), Effect.fail(new DeviceUnreachable())),
    ),
    Effect.timeoutOrElse({
      duration: dialing.attempt,
      orElse: () => Effect.fail(new DeviceUnreachable()),
    }),
  );
  return channel satisfies DataChannel;
});

/**
 * Answers the offer of another device, and lets it read `place` from then on,
 * until it leaves or this scope ends.
 */
export const answerRing = Effect.fnUntraced(function* (
  offer: string,
  place: typeof Vfs.Service,
  dialing: Dialing = usualDialing,
) {
  const around = yield* Effect.scope;
  const scope = yield* Scope.fork(around);
  const answering = Effect.gen(function* () {
    const peer = yield* connection;
    const opened = yield* Deferred.make<WebSocketLike>();
    peer.addEventListener("datachannel", ({ channel }) => {
      // Now, or the first that it says is lost.
      Deferred.doneUnsafe(opened, Effect.succeed(socketOf(channel)));
    });
    yield* Effect.promise(() =>
      peer.setRemoteDescription({ type: "offer", sdp: offer }),
    );
    const answer = yield* described(peer, dialing);
    yield* Deferred.await(opened).pipe(
      Effect.timeout(dialing.attempt),
      Effect.flatMap((socket) => answerDevice(socket, place)),
      Effect.raceFirst(failed(peer)),
      Effect.ignoreCause,
      Effect.ensuring(Scope.close(scope, Exit.void)),
      Effect.forkIn(around),
    );
    return answer;
  });
  return yield* answering.pipe(
    Scope.provide(scope),
    Effect.onError(() => Scope.close(scope, Exit.void)),
  );
});
