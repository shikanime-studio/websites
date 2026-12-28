import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { forgetLocation, readLocations, sendLocation } from "./ask-locations";

afterEach(() => {
  vi.unstubAllGlobals();
});

const tokens = fc.stringMatching(/^[a-z0-9]{1,20}$/);
const statuses = fc.integer({ min: 400, max: 599 });
const locations = fc.array(
  fc.record({
    name: fc.string(),
    lat: fc.integer({ min: -90, max: 90 }),
    lng: fc.integer({ min: -180, max: 180 }),
    updatedAt: fc.date({ noInvalidDate: true, min: new Date(0) }),
  }),
);

const answer = (body: unknown, status = 200) => {
  const fetched = vi.fn(() =>
    Promise.resolve(new Response(JSON.stringify(body), { status })),
  );
  vi.stubGlobal("fetch", fetched);
  return fetched;
};

describe("readLocations", () => {
  it("reads what the server tells", async () => {
    await fc.assert(
      fc.asyncProperty(tokens, locations, async (token, shared) => {
        const fetched = answer({ locations: shared });
        expect(await readLocations(token)).toEqual(shared);
        expect(fetched).toHaveBeenCalledWith(`/api/share/${token}/location`);
      }),
    );
  });

  it("shows nobody when the server refuses or says something else", async () => {
    await fc.assert(
      fc.asyncProperty(
        tokens,
        fc.oneof(
          fc.tuple(fc.jsonValue(), fc.constant(200)),
          fc.tuple(locations, statuses),
        ),
        async (token, [body, status]) => {
          answer(body, status);
          expect(await readLocations(token)).toEqual([]);
        },
      ),
    );
  });
});

describe("sendLocation", () => {
  it("fails when the server refuses, so that the person is told", async () => {
    await fc.assert(
      fc.asyncProperty(tokens, statuses, async (token, status) => {
        answer({}, status);
        const position = { lat: 0, lng: 0, accuracy: 1 };
        await expect(sendLocation(token, position)).rejects.toThrow(
          String(status),
        );
      }),
    );
  });
});

describe("forgetLocation", () => {
  it("asks once: by beacon, or by fetch when that is refused", async () => {
    await fc.assert(
      fc.asyncProperty(tokens, fc.boolean(), async (token, taken) => {
        const fetched = answer({});
        const sendBeacon = vi.fn(() => taken);
        vi.stubGlobal("navigator", { sendBeacon });
        await forgetLocation(token);
        expect(sendBeacon).toHaveBeenCalledOnce();
        expect(fetched).toHaveBeenCalledTimes(taken ? 0 : 1);
      }),
    );
  });
});
