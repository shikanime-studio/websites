import type { Position } from "./live";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_MS, liveSince, RESEND_MS, shareLive } from "./live";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** A browser, and a server whose answers to positions take `delay` to arrive. */
function world(delay = 0) {
  let tell: PositionCallback = () => {};
  let refuse: PositionErrorCallback = () => {};
  let watching = false;
  const seen: { position: Position | null; sent: number } = {
    position: null,
    sent: 0,
  };
  const errors: string[] = [];
  const stop = shareLive({
    geolocation: {
      watchPosition: (onPosition, onError) => {
        tell = onPosition;
        refuse = onError ?? refuse;
        watching = true;
        return 7;
      },
      clearWatch: (id) => {
        expect(id).toBe(7);
        watching = false;
      },
    },
    send: async (position) => {
      await new Promise((resolve) => setTimeout(resolve, delay));
      seen.position = position;
      seen.sent += 1;
    },
    clear: () => {
      seen.position = null;
      return Promise.resolve();
    },
    onError: (reason) => errors.push(reason),
  });
  return {
    seen,
    errors,
    stop,
    isWatching: () => watching,
    move: (lat: number, lng: number) => {
      tell({
        coords: { latitude: lat, longitude: lng, accuracy: 5 },
      } as GeolocationPosition);
    },
    refuse: () => {
      refuse({ code: 1 } as GeolocationPositionError);
    },
  };
}

describe("shareLive", () => {
  it("keeps the position of someone who stays where they are", async () => {
    const { move, seen, stop } = world();
    move(48.8, 2.3);
    await vi.advanceTimersByTimeAsync(LIVE_MS * 2);
    expect(seen.position).toEqual({ lat: 48.8, lng: 2.3, accuracy: 5 });
    expect(seen.sent).toBeGreaterThan(LIVE_MS / RESEND_MS);
    stop();
  });

  it("leaves nothing behind, whenever it ends and however slow the network", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            lat: fc.integer({ min: -90, max: 90 }),
            wait: fc.integer({ min: 0, max: 90_000 }),
          }),
          { maxLength: 6 },
        ),
        fc.integer({ min: 0, max: 20_000 }),
        fc.constantFrom("stop" as const, "refuse" as const),
        async (moves, delay, ending) => {
          const live = world(delay);
          for (const { lat, wait } of moves) {
            live.move(lat, 0);
            await vi.advanceTimersByTimeAsync(wait);
          }
          live[ending]();
          await vi.advanceTimersByTimeAsync(LIVE_MS);
          expect(live.seen.position).toBeNull();
          expect(live.isWatching()).toBe(false);
          expect(live.errors).toEqual(ending === "refuse" ? ["denied"] : []);
          const { sent } = live.seen;
          await vi.advanceTimersByTimeAsync(LIVE_MS);
          expect(live.seen.sent).toBe(sent);
        },
      ),
    );
  });
});

describe("liveSince", () => {
  it("leaves room for a few lost messages before a position goes", () => {
    expect(LIVE_MS).toBeGreaterThanOrEqual(3 * RESEND_MS);
    expect(liveSince(new Date(LIVE_MS)).getTime()).toBe(0);
  });
});
