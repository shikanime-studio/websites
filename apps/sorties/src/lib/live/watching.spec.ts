import type { Watching } from "./watching";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { position } from "../../testings/places";
import { initial, Link, next, Sharing, WatchingEvent } from "./watching";

const people = fc.array(
  fc.record({
    seat: fc.string(),
    name: fc.string(),
    whose: fc.constantFrom("mine", "theirs"),
    position,
    seenAt: fc.nat(),
  }),
  { maxLength: 4 },
);
const event = fc.oneof(
  people.map((people) => WatchingEvent.Meet({ people })),
  fc
    .constantFrom(Link.Opening(), Link.Live(), Link.Lost())
    .map((link) => WatchingEvent.Connect({ link })),
  fc
    .constantFrom(Sharing.Denied(), Sharing.Refused())
    .map((why) => WatchingEvent.Unshare({ why })),
  fc.constantFrom(
    WatchingEvent.Start(),
    WatchingEvent.Stop(),
    WatchingEvent.Locate(),
  ),
);
/** Wherever events can lead a page. */
const anywhere = fc
  .array(event)
  .map((events) =>
    events.reduce<Watching>((state, event) => next(state, event), initial),
  );

describe("next", () => {
  it("takes oneself away at once, and nobody else", async () => {
    await fc.assert(
      fc.property(anywhere, people, (from, people) => {
        const met = next(from, WatchingEvent.Meet({ people }));
        const stopped = next(met, WatchingEvent.Stop());
        expect(stopped).toEqual({
          ...from,
          sharing: Sharing.Off(),
          people: people.filter(({ whose }) => whose === "theirs"),
        });
      }),
    );
  });

  it("shares only once someone starts to", async () => {
    await fc.assert(
      fc.property(anywhere, event, (from, event) => {
        const isOn = Sharing.$is("On");
        if (isOn(next(from, event).sharing) && !isOn(from.sharing)) {
          expect(event).toEqual(WatchingEvent.Start());
        }
      }),
    );
  });

  it("never forgets that the server may still show this device", async () => {
    await fc.assert(
      fc.property(anywhere, fc.array(event), (from, events) => {
        const located = next(from, WatchingEvent.Locate());
        const later = events.reduce<Watching>((s, e) => next(s, e), located);
        expect(later.hasShared).toBe(true);
      }),
    );
  });
});
