import type { Following } from "./following";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { follow, notFollowing } from "./following";

/** An address and a screen, where what is written takes its time. */
function makePage(address: string | undefined, shown: string | undefined) {
  let following: Following = notFollowing;
  const seen = { address, shown };
  const look = () => {
    const { next, show } = follow(following, seen);
    following = next;
    if (show !== undefined) seen.shown = show;
  };
  const arrive = () => {
    if (following.writing === undefined) return;
    seen.address = following.writing;
    look();
  };
  look();
  return {
    seen,
    arrive,
    isAtRest: () => following.writing === undefined,
    choose: (photo: string) => {
      seen.shown = photo;
      look();
    },
    goTo: (photo: string | undefined) => {
      seen.address = photo;
      look();
    },
  };
}

const photo = fc.constantFrom("a", "b", "c", "d");
const address = fc.option(photo, { nil: undefined });
const event = fc.oneof(
  fc.record({ kind: fc.constant("choose" as const), photo }),
  fc.record({ kind: fc.constant("arrive" as const) }),
);
type Event = typeof event extends fc.Arbitrary<infer E> ? E : never;

const play = (page: ReturnType<typeof makePage>, events: readonly Event[]) => {
  for (const one of events) {
    if (one.kind === "choose") page.choose(one.photo);
    else page.arrive();
  }
};

describe("what is on screen, such as the photo, in the address", () => {
  it("is shown when a page is loaded, whatever was on screen before", async () => {
    await fc.assert(
      fc.property(photo, address, (asked, shown) => {
        expect(makePage(asked, shown).seen.shown).toBe(asked);
      }),
    );
  });

  it("follows the one on screen, and never takes a photo back", async () => {
    await fc.assert(
      fc.property(address, photo, fc.array(event), (asked, last, events) => {
        const page = makePage(asked, undefined);
        play(page, events);
        page.choose(last);
        page.arrive();
        expect(page.seen).toEqual({ address: last, shown: last });
      }),
    );
  });

  it("changes nothing on screen while it is written", async () => {
    await fc.assert(
      fc.property(address, photo, fc.array(event), (asked, first, events) => {
        const page = makePage(asked, undefined);
        let chosen = first;
        page.choose(first);
        for (const one of events) {
          play(page, [one]);
          if (one.kind === "choose") chosen = one.photo;
          expect(page.seen.shown).toBe(chosen);
        }
      }),
    );
  });

  it("is written again for an address without one", async () => {
    await fc.assert(
      fc.property(address, photo, (asked, chosen) => {
        const page = makePage(asked, undefined);
        page.choose(chosen);
        page.arrive();
        page.goTo(undefined);
        page.arrive();
        expect(page.seen).toEqual({ address: chosen, shown: chosen });
      }),
    );
  });

  it("leads back to another one, whatever was chosen before", async () => {
    await fc.assert(
      fc.property(photo, fc.array(event), (back, events) => {
        const page = makePage(undefined, undefined);
        play(page, events);
        page.arrive();
        page.goTo(back);
        expect(page.isAtRest()).toBe(true);
        page.arrive();
        expect(page.seen).toEqual({ address: back, shown: back });
      }),
    );
  });
});
