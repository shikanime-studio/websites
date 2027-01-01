import { Effect, Option, Queue, Schema, Stream } from "effect";

/** Tells the other windows of Fade on this device whose edits were saved. */
export interface OtherWindows {
  readonly tell: (key: string) => Effect.Effect<void>;
  /** The photos that they tell of, for as long as it is listened to. */
  readonly told: Stream.Stream<string>;
}

const readKey = Schema.decodeUnknownOption(Schema.String);

/** A channel never hears itself, so all of a page have to share one. */
export const otherWindows = (name: string): OtherWindows => {
  let opened: BroadcastChannel | undefined;
  const channel = () => (opened ??= new BroadcastChannel(name));
  return {
    tell: (key) => Effect.sync(() => channel().postMessage(key)),
    told: Stream.callback<string>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const hear = ({ data }: MessageEvent<unknown>) =>
            Option.map(readKey(data), (key) => Queue.offerUnsafe(queue, key));
          channel().addEventListener("message", hear);
          return hear;
        }),
        (hear) =>
          Effect.sync(() => channel().removeEventListener("message", hear)),
      ),
    ),
  };
};
