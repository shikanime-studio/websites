import type { LivePosition } from "@shikanime-studio/sorties-sdk/live";
import { Duration } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { usual } from "../../testings/policy";
import { followPosition } from "./share";

const where = fc.record({
  latitude: fc.double({ min: -90, max: 90, noNaN: true }),
  longitude: fc.double({ min: -180, max: 180, noNaN: true }),
  accuracy: fc.double({ min: 0, max: 1e7, noNaN: true }),
});
const happening = fc.oneof(
  { weight: 4, arbitrary: where.map((coords) => ({ do: "move", coords })) },
  fc.record({
    do: fc.constant("fail" as const),
    code: fc.constantFrom(1, 2, 3),
  }),
  fc.record({ do: fc.constant("stop" as const) }),
);

/** The browser, as it tells where the device is. */
function browser() {
  let tell: PositionCallback = () => {};
  let fail: PositionErrorCallback = () => {};
  let watching = 0;
  return {
    watching: () => watching,
    tell: (coords: unknown) => {
      tell({ coords } as GeolocationPosition);
    },
    fail: (code: number) => {
      fail({ code, PERMISSION_DENIED: 1 } as GeolocationPositionError);
    },
    geolocation: {
      watchPosition: (
        onPosition: PositionCallback,
        onError?: PositionErrorCallback | null,
      ) => {
        tell = onPosition;
        fail = onError ?? fail;
        watching += 1;
        return 7;
      },
      clearWatch: () => {
        watching -= 1;
      },
    },
  };
}

describe("followPosition", () => {
  it("tells each position until it is stopped or not allowed, then nothing", async () => {
    await fc.assert(
      fc.property(fc.array(happening), (happenings) => {
        const { geolocation, tell, fail, watching } = browser();
        const told: LivePosition[] = [];
        let denied = 0;
        const stop = followPosition({
          ...usual.live,
          geolocation,
          onPosition: (position) => told.push(position),
          onDenied: () => {
            denied += 1;
          },
        });
        const end = happenings.findIndex(
          (each) => each.do === "stop" || ("code" in each && each.code === 1),
        );
        for (const each of happenings) {
          if ("coords" in each) tell(each.coords);
          else if ("code" in each) fail(each.code);
          else stop();
        }
        const before = end < 0 ? happenings : happenings.slice(0, end);
        expect(told.map(({ lat, lng }) => [lat, lng])).toEqual(
          before.flatMap((each) =>
            "coords" in each
              ? [[each.coords.latitude, each.coords.longitude]]
              : [],
          ),
        );
        expect(told.every(({ accuracy }) => accuracy <= 100_000)).toBe(true);
        expect(watching()).toBe(end < 0 ? 1 : 0);
        const last = end < 0 ? undefined : happenings[end];
        expect(denied).toBe(last && "code" in last ? 1 : 0);
      }),
    );
  });
});

describe("the times", () => {
  it("leave room for a few lost messages before a position goes", () => {
    const { live, room } = usual;
    const [kept, resent, sent, recent, silent] = [
      live.positionKeptFor,
      live.resentEvery,
      live.sentEvery,
      live.recentFor,
      room.silentFor,
    ].map((span) => Duration.toMillis(span));
    expect(kept).toBeGreaterThanOrEqual(3 * Number(resent));
    // Someone who stands still is not shown as last seen a while ago.
    expect(recent).toBeGreaterThan(Number(resent) + Number(sent));
    expect(recent).toBeLessThan(Number(kept));
    // Nor is a phone in a pocket taken to be gone.
    expect(silent).toBeGreaterThan(Number(resent));
  });
});
