import * as fc from "fast-check";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { makeRecorder } from "./recorder";
import { watchPage, withGap } from "./watch-page";

/** Frames come when the test says so. */
let frame: FrameRequestCallback | null = null;
beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal("requestAnimationFrame", (next: FrameRequestCallback) => {
    frame = next;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => (frame = null));
});
afterEach(() => vi.unstubAllGlobals());

const tell = (type: string) => window.dispatchEvent(new Event(type));
const draw = (now: number) => frame?.(now);
const gaps = fc.array(fc.integer({ min: 1, max: 1000 }), {
  minLength: 1,
  maxLength: 20,
});

it("measures a drag from its first move to its end, and no press", async () => {
  await fc.assert(
    fc.property(
      gaps,
      fc.boolean(),
      fc.constantFrom("pointerup", "pointercancel"),
      (times, isDrag, end) => {
        const recorder = makeRecorder(sessionStorage, () => 0);
        const stop = watchPage(recorder);
        tell("pointermove");
        expect(frame).toBeNull();

        tell("pointerdown");
        draw(0);
        if (isDrag) tell("pointermove");
        let now = 0;
        for (const gap of times) draw((now += gap));
        tell(end);
        expect(frame).toBeNull();
        stop();

        expect(recorder.record().drags).toEqual(
          isDrag
            ? [times.reduce(withGap, { frames: 0, lasted: 0, longest: 0 })]
            : [],
        );
      },
    ),
  );
});

it("notes what nobody caught, until it stops listening", async () => {
  await fc.assert(
    fc.property(fc.string({ minLength: 1 }), (message) => {
      const recorder = makeRecorder(sessionStorage, () => 0);
      const before = recorder.record().troubles.length;
      expect(before).toBe(0);
      const stop = watchPage(recorder);
      const fail = (error: Error | null) =>
        window.dispatchEvent(new ErrorEvent("error", { error }));
      fail(new RangeError(message));
      // Browsers remark on layouts this way.
      fail(null);
      stop();
      fail(new TypeError(message));
      expect(recorder.record().troubles).toMatchObject([
        { name: "RangeError", said: message, times: 1 },
      ]);
      sessionStorage.clear();
    }),
  );
});
