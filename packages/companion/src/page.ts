import type { NotUnderstood, Talk } from "@shikanime-studio/mcp";
import type { SocketError } from "effect/socket/Socket";
import type { AcpMessage, AssistantId, CameraState, Shot } from "./messages";
import { talk } from "@shikanime-studio/mcp";
import { Data, Effect, FiberSet, Schema, Stream } from "effect";
import { makeWebSocket } from "effect/socket/Socket";
import { introduce } from "./greeting";
import { ThisComputer, ToCompanion, ToPage } from "./messages";

/** The page's end of the connection. */

export { TurnedAway } from "./greeting";

export interface PageOptions {
  readonly port: number;
  /** What the companion knows too. It is never sent. */
  readonly secret: string;
}

/** Reaches the companion. `closed` ends when it is gone. */
export const open = Effect.fnUntraced(function* ({
  port,
  secret,
}: PageOptions) {
  const socket = yield* makeWebSocket(`ws://${ThisComputer}:${port}`);
  const connection = yield* talk(socket, ToPage, ToCompanion);
  const assistants = yield* introduce(connection, secret);
  return {
    ...connection,
    assistants,
    closed: Effect.ignore(Effect.forever(connection.receive)),
  };
});

/** An assistant that runs until the scope closes, as two streams of ACP. */
export const start = Effect.fnUntraced(function* (
  assistant: AssistantId,
  options: PageOptions,
) {
  const { receive, send } = yield* open(options);
  yield* send({ _tag: "start", assistant });
  const run = yield* FiberSet.makeRuntimePromise();
  const readable = new ReadableStream<AcpMessage>({
    pull: (controller) =>
      run(receive).then(
        (said) => {
          // A stream asks again only once it was given something.
          if (said._tag === "acp") controller.enqueue(said.message);
          else controller.close();
        },
        (cause: unknown) => controller.error(cause),
      ),
  });
  const writable = new WritableStream<AcpMessage>({
    write: (message) => run(send({ _tag: "acp", message })),
  });
  return { readable, writable };
});

/** What is heard of a camera: how it is, or a photo that it took. */
export type FromCamera = Data.TaggedEnum<{
  State: { readonly state: CameraState };
  Photo: {
    readonly name: string;
    readonly bytes: Uint8Array<ArrayBuffer>;
    /** Says that the page has it for good. Until then, the program keeps it. */
    readonly kept: Effect.Effect<void, SocketError>;
  };
  /** One that the page has no room for. It is only on the card. */
  LeftOut: { readonly name: string };
}>;

export const FromCamera = Data.taggedEnum<FromCamera>();

/** More came than it was said to be. */
export class ShotTooLarge extends Schema.TaggedError<ShotTooLarge>()(
  "ShotTooLarge",
  { size: Schema.Finite },
) {}

export interface CameraOptions extends PageOptions {
  /** The most bytes that one photo may have. Larger ones are left out. */
  readonly largest: number;
}

/** Puts the parts of a photo together, which come right after it was told. */
const gather = Effect.fnUntraced(function* (
  { size }: Shot,
  { receive }: Talk<ToPage, ToCompanion>,
) {
  const bytes = new Uint8Array(size);
  let at = 0;
  while (at < size) {
    const said = yield* receive;
    if (said._tag !== "part") continue;
    if (at + said.bytes.length > size) {
      return yield* new ShotTooLarge({ size: at + said.bytes.length });
    }
    bytes.set(said.bytes, at);
    at += said.bytes.length;
  }
  return bytes;
});

/** What the camera of this computer does, for as long as someone listens. */
export const shoot = ({ largest, ...options }: CameraOptions) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const connection = yield* open(options);
      const { receive, send } = connection;
      yield* send({ _tag: "shoot" });
      const hear = Effect.fnUntraced(function* (
        said: ToPage,
      ): Effect.fn.Return<
        ReadonlyArray<FromCamera>,
        ShotTooLarge | SocketError | NotUnderstood
      > {
        if (said._tag === "camera") return [FromCamera.State(said)];
        if (said._tag !== "shot") return [];
        const { id, name, size } = said;
        const kept = send({ _tag: "kept", id });
        if (size > largest) {
          yield* kept;
          return [FromCamera.LeftOut({ name })];
        }
        const bytes = yield* gather(said, connection);
        return [FromCamera.Photo({ name, bytes, kept })];
      });
      return Stream.fromEffectRepeat(receive).pipe(
        Stream.mapEffect(hear),
        Stream.flatMap(Stream.fromIterable),
      );
    }),
  );
