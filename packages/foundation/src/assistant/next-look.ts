import { Stream } from "effect";

/**
 * The next time that the user comes to this tab. Of several, the one that they
 * used last answers assistants, as it has open what they mean.
 */
export const nextLook = Stream.suspend(() =>
  Stream.merge(
    Stream.fromEventListener(window, "focus"),
    Stream.fromEventListener(document, "visibilitychange"),
  ),
).pipe(
  Stream.filter(() => document.visibilityState === "visible"),
  Stream.take(1),
  Stream.runDrain,
);
