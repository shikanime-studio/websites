import type { Telling } from "./doings";
import type { Drag } from "./record";
import type { Recorder } from "./recorder";
import { PAGE_POLICY } from "../config";
import { last } from "./record";
import { uncaught } from "./trouble";

/** Adds up the times between frames. */
export const withGap = (drag: Drag, gap: number): Drag => ({
  frames: drag.frames + 1,
  lasted: drag.lasted + gap,
  longest: Math.max(drag.longest, gap),
  gaps: last(drag.gaps, gap, PAGE_POLICY.record.gaps),
});

export const noDrag: Drag = { frames: 0, lasted: 0, longest: 0, gaps: [] };

/** Counts frames while a finger or the mouse drags something, and only then. */
function watchDrags(to: Recorder, signal: AbortSignal) {
  let request = 0;
  /** Null while nothing is held, and until it moves. */
  let drag: Drag | null = null;
  let isHeld = false;

  const end = () => {
    cancelAnimationFrame(request);
    if (drag && drag.frames > 0) to.note({ _tag: "dragged", drag });
    drag = null;
    isHeld = false;
  };
  const start = () => {
    end();
    isHeld = true;
    let before: number | undefined;
    const count = (now: number) => {
      if (drag && before !== undefined) drag = withGap(drag, now - before);
      before = now;
      request = requestAnimationFrame(count);
    };
    request = requestAnimationFrame(count);
  };
  const move = () => {
    if (isHeld) drag ??= noDrag;
  };

  const options = { capture: true, passive: true, signal };
  addEventListener("pointerdown", start, options);
  addEventListener("pointermove", move, options);
  addEventListener("pointerup", end, options);
  addEventListener("pointercancel", end, options);
  signal.addEventListener("abort", end);
}

/** Notes what nothing in Fade was ready for. Until the result is run. */
export function watchErrors(to: Pick<Telling, "note">): () => void {
  const watching = new AbortController();
  const { signal } = watching;
  const fail = (error: unknown) =>
    to.note({ _tag: "trouble", trouble: uncaught(error, Date.now()) });

  addEventListener(
    "error",
    // Without one it is a remark of the browser, not a failure.
    ({ error }) => {
      if (error) fail(error);
    },
    { signal },
  );
  addEventListener(
    "unhandledrejection",
    ({ reason }: PromiseRejectionEvent) => fail(reason),
    { signal },
  );
  return () => watching.abort();
}

/** Notes drags, and when the tab is put away. Until the result is run. */
export function watchPage(to: Recorder): () => void {
  const watching = new AbortController();
  const { signal } = watching;
  // A phone ends hidden tabs as it likes.
  addEventListener("pagehide", to.rest, { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) to.rest();
    },
    { signal },
  );
  watchDrags(to, signal);
  return () => watching.abort();
}
