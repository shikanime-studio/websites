// @vitest-environment node
import { Duration, Effect, Layer } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { placesHandlers } from "./server";

const agent = "Test/1.0 (https://test.example)";
const { GET } = placesHandlers({
  agent,
  policy: Effect.succeed({
    patience: Duration.seconds(5),
    mostOffered: 6,
    keptFor: Duration.days(1),
  }),
  telemetry: Layer.empty,
});
const ask = (query: Record<string, string>) =>
  GET({
    request: new Request(
      `https://test.example/api/places?${new URLSearchParams(query).toString()}`,
    ),
  });

const photon = vi.fn<typeof fetch>();
const answering = (answer: () => Response) => {
  photon.mockReset().mockImplementation(() => Promise.resolve(answer()));
  vi.stubGlobal("fetch", photon);
};
afterEach(() => vi.unstubAllGlobals());

const found = fc.record({
  properties: fc.record({ name: fc.stringMatching(/^[A-Z][a-z]{3,9}$/) }),
  geometry: fc.record({
    coordinates: fc.tuple(
      fc.integer({ min: -180, max: 180 }),
      fc.integer({ min: -90, max: 90 }),
    ),
  }),
});

describe("the search of places", () => {
  it("tells what Photon found, and who asks", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(found, { minLength: 1, maxLength: 6 }),
        fc.stringMatching(/^[a-zé ]{1,20}[a-z]{3}$/),
        async (features, text) => {
          answering(() => Response.json({ features }));
          const response = await ask({ q: text });
          expect(await response.json()).toEqual({
            places: features.map(({ properties, geometry }) => ({
              label: properties.name,
              lon: geometry.coordinates[0],
              lat: geometry.coordinates[1],
            })),
          });
          expect(response.headers.get("cache-control")).toMatch(/^public/);
          const [url, init] = photon.mock.calls[0] ?? [];
          expect(new URL(String(url)).searchParams.get("q")).toBe(text.trim());
          expect(new Headers(init?.headers).get("user-agent")).toBe(agent);
        },
      ),
    );
  });

  it("finds nothing when Photon is away, and keeps no such answer", async () => {
    for (const answer of [
      () => new Response("busy", { status: 503 }),
      () => new Response("<html>"),
    ]) {
      answering(answer);
      const response = await ask({ q: "Bercy" });
      expect(await response.json()).toEqual({ places: [] });
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("asks nobody about what is no question", async () => {
    answering(() => Response.json({ features: [] }));
    await ask({});
    await ask({ q: "ab" });
    await ask({ at: "here" });
    expect(photon).not.toHaveBeenCalled();
  });
});
