import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { followChoice } from "./choice";

const value = fc.constantFrom("en", "fr", "ja");
const step = fc.oneof(
  fc.record({ here: value }),
  fc.record({ elsewhere: value }),
  fc.record({ returns: fc.constantFrom("pageshow", "visibilitychange") }),
);

beforeEach(() => {
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", new EventTarget());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a choice that all apps share", () => {
  it("is on the page whenever someone comes back to it", async () => {
    await fc.assert(
      fc.property(value, fc.array(step), (first, steps) => {
        let page: string = first;
        let cookie: string | undefined;
        const told = vi.fn();
        const choice = followChoice({
          current: () => page,
          show: (next) => {
            page = next;
          },
          chosen: () => cookie,
        });
        const leave = choice.subscribe(told);
        for (const next of steps) {
          const before = page;
          told.mockClear();
          if ("here" in next) {
            cookie = next.here;
            choice.set(next.here);
            expect(page).toBe(next.here);
          } else if ("elsewhere" in next) {
            cookie = next.elsewhere;
          } else {
            const target = next.returns === "pageshow" ? window : document;
            target.dispatchEvent(new Event(next.returns));
            expect(page).toBe(cookie ?? first);
          }
          expect(choice.written()).toBe(first);
          if (page !== before) expect(told).toHaveBeenCalled();
        }
        leave();
        const last = page;
        cookie = first;
        window.dispatchEvent(new Event("pageshow"));
        expect(page).toBe(last);
      }),
    );
  });

  it("is caught up with as soon as the page listens", async () => {
    await fc.assert(
      fc.property(value, value, (written, chosen) => {
        let page = written;
        const leave = followChoice({
          current: () => page,
          show: (next) => {
            page = next;
          },
          chosen: () => chosen,
        }).subscribe(() => {});
        expect(page).toBe(chosen);
        leave();
      }),
    );
  });
});
