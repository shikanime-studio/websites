import * as fc from "fast-check";
import { describe, it } from "vitest";
import { markOf, next, Picture, PictureEvent } from "./picture";

const src = fc.constantFrom("a", "b", "c");
const answer = fc.oneof(
  src.map((src) => PictureEvent.Loaded({ src })),
  src.map((src) => PictureEvent.Broke({ src })),
);
const asked = fc
  .option(src, { nil: undefined })
  .map((src) => PictureEvent.Asked({ src }));
const events = fc.array(fc.oneof(asked, answer));
const after = (events: readonly PictureEvent[]) =>
  events.reduce(next, Picture.None());

describe("the states of a picture", () => {
  it("tell the last answer since the address was asked for", () => {
    const isAsked = PictureEvent.$is("Asked");
    fc.assert(
      fc.property(events, (events) => {
        const src = events.findLast(isAsked)?.src;
        const mark = markOf(after(events));
        if (src === undefined) return mark === "none";
        // Asking again for the same address keeps what is known of it.
        const other = events.findLastIndex((e) => isAsked(e) && e.src !== src);
        const since = events.slice(other + 1);
        const last = since
          .slice(since.findIndex(isAsked) + 1)
          .findLast((event) => !isAsked(event) && event.src === src);
        if (!last) return mark === "loading";
        return mark === (last._tag === "Loaded" ? "shown" : "failed");
      }),
      { numRuns: 1000 },
    );
  });

  it("stay the same object when an event tells nothing new", () => {
    fc.assert(
      fc.property(events, fc.oneof(asked, answer), (events, event) => {
        const once = next(after(events), event);
        return next(once, event) === once;
      }),
    );
  });

  it("don't change by an answer about another address", () => {
    fc.assert(
      fc.property(events, answer, (events, event) => {
        const picture = after(events);
        fc.pre(picture._tag === "None" || picture.src !== event.src);
        return next(picture, event) === picture;
      }),
    );
  });
});
