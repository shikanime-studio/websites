import { Effect, Schema } from "effect";

/** A page that did not open in time, or at all. */
// eslint-disable-next-line unicorn/throw-new-error -- declares a class, throws nothing
export class QuietPageFailed extends Schema.TaggedError<QuietPageFailed>()(
  "QuietPageFailed",
  {},
) {}

/**
 * Opens an address, and all it leads to, out of sight. Ends when the last page
 * is there, whichever it is: a page of another site says nothing of itself.
 */
export function openQuietly(url: string): Effect.Effect<void, QuietPageFailed> {
  return Effect.acquireUseRelease(
    Effect.sync(() => {
      const frame = document.createElement("iframe");
      frame.hidden = true;
      frame.src = url;
      return frame;
    }),
    (frame) =>
      Effect.callback<void>((resume) => {
        frame.addEventListener("load", () => resume(Effect.void), {
          once: true,
        });
        document.body.appendChild(frame);
      }),
    (frame) => Effect.sync(() => frame.remove()),
  ).pipe(
    Effect.timeoutOrElse({
      duration: "15 seconds",
      orElse: () => Effect.fail(new QuietPageFailed({})),
    }),
  );
}
