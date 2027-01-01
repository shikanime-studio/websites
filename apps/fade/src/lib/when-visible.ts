import { Effect, Stream } from "effect";

/** Nobody looks at a page that is hidden, so what it shows can wait. */
export const whenVisible = Effect.suspend(() =>
  document.visibilityState === "visible"
    ? Effect.void
    : Stream.fromEventListener(document, "visibilitychange").pipe(
        Stream.filter(() => document.visibilityState === "visible"),
        Stream.runHead,
        Effect.asVoid,
      ),
);
