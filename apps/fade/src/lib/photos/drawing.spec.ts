import * as fc from "fast-check";
import { describe, it } from "vitest";
import { next, Progress, ProgressEvent } from "./drawing";

const drawings = [{ id: 0 }, { id: 1 }, { id: 2 }];
const drawing = fc.constantFrom(...drawings);
const event = fc.oneof(
  drawing.map((drawing) => ProgressEvent.Asked({ drawing })),
  drawing.map((drawing) => ProgressEvent.Drawn({ drawing })),
  fc.nat(4).map((frame) => ProgressEvent.Waited({ frame })),
  fc.constant(ProgressEvent.Left()),
);
const after = (events: readonly ProgressEvent[]) =>
  events.reduce(next, Progress.Rest({ frame: 0 }));
const progress = fc.array(event).map(after);

describe("the drawing of a photo", () => {
  it("rests once the last one asked for is drawn, and not before", async () => {
    await fc.assert(
      fc.property(progress, drawing, drawing, (progress, last, drawn) => {
        const asked = next(progress, ProgressEvent.Asked({ drawing: last }));
        const { _tag } = next(asked, ProgressEvent.Drawn({ drawing: drawn }));
        return (_tag === "Rest") === (drawn === last);
      }),
    );
  });

  it("is slow only when nothing was drawn since the wait began", async () => {
    await fc.assert(
      fc.property(progress, fc.nat(4), (progress, frame) => {
        const waited = next(progress, ProgressEvent.Waited({ frame }));
        const isNew = waited._tag === "Slow" && progress._tag !== "Slow";
        return (
          isNew === (progress._tag === "Drawing" && progress.frame === frame)
        );
      }),
    );
  });

  it("stays slow from frame to frame until it rests", async () => {
    await fc.assert(
      fc.property(progress, event, (progress, event) => {
        fc.pre(progress._tag === "Slow");
        const { _tag } = next(progress, event);
        return _tag === "Slow" || _tag === "Rest";
      }),
    );
  });
});
