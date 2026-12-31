import type { Duration } from "effect";
import { Effect, Schema } from "effect";
import { usualQuietPage } from "./usual";

/** A page that did not open in time, or at all. */
export class QuietPageFailed extends Schema.TaggedError<QuietPageFailed>()(
  "QuietPageFailed",
  {},
) {}

/**
 * Opens an address, and all it leads to, out of sight. Ends when the last page
 * is there, whichever it is: a page of another site says nothing of itself.
 */
export function openQuietly(
  url: string,
  { within = usualQuietPage }: { readonly within?: Duration.Input } = {},
): Effect.Effect<void, QuietPageFailed> {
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
      duration: within,
      orElse: () => Effect.fail(new QuietPageFailed({})),
    }),
  );
}
