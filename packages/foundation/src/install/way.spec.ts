import type { Place } from "./way";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { browsers, userAgent } from "../testings/install";
import { Heard } from "./offers";
import { menuOf, wayOf } from "./way";

const place: fc.Arbitrary<Place> = fc.record({
  display: fc.constantFrom("app" as const, "browser" as const),
  userAgent: fc.oneof(userAgent, fc.string()),
  touchPoints: fc.nat({ max: 10 }),
});
const offered = Heard.Offered({ offer: { prompt: () => undefined } });
const heard = fc.constantFrom(Heard.Nothing(), offered, Heard.Installed());

describe("wayOf", () => {
  it("has nothing left to install in the app itself", async () => {
    await fc.assert(
      fc.property(heard, place, (said, where) => {
        const { _tag } = wayOf(said, { ...where, display: "app" });
        expect(_tag).toBe("Installed");
      }),
    );
  });

  it("asks in every browser that lets the page ask", async () => {
    await fc.assert(
      fc.property(place, (where) => {
        const way = wayOf(offered, { ...where, display: "browser" });
        expect(way._tag).toBe("Offered");
      }),
    );
  });
});

describe("menuOf", () => {
  it.each([
    ...browsers.browser.map((agent) => [agent, "browser"] as const),
    ...browsers.share.map((agent) => [agent, "share"] as const),
    ...browsers.file.map((agent) => [agent, "file"] as const),
    ...browsers.none.map((agent) => [agent, undefined] as const),
  ])("knows the menu of %s", (agent, menu) => {
    expect(
      menuOf({ display: "browser", userAgent: agent, touchPoints: 0 }),
    ).toBe(menu);
  });

  it("takes a Mac that can be touched for the iPad that it is", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 2, max: 10 }), (touchPoints) => {
        const [agent] = browsers.file;
        expect(
          menuOf({ display: "browser", userAgent: agent, touchPoints }),
        ).toBe("share");
      }),
    );
  });
});
