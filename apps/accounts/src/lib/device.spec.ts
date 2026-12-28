import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { deviceOf } from "./device";

const version = fc
  .tuple(fc.nat({ max: 200 }), fc.nat({ max: 99 }))
  .map((parts) => parts.join("."));

/** How each system and browser names itself, beside what it passes for. */
const systems = {
  Windows: "Windows NT 10.0; Win64; x64",
  Android: "Linux; Android 15; Pixel 9",
  iOS: "iPhone; CPU iPhone OS 18_1 like Mac OS X",
  macOS: "Macintosh; Intel Mac OS X 10_15_7",
  Linux: "X11; Linux x86_64",
};
const browsers = {
  Edge: (at: string) => `Chrome/${at} Safari/537.36 Edg/${at}`,
  Opera: (at: string) => `Chrome/${at} Safari/537.36 OPR/${at}`,
  Firefox: (at: string) => `Gecko/20100101 Firefox/${at}`,
  Chrome: (at: string) => `Chrome/${at} Safari/537.36`,
  Safari: (at: string) => `Version/${at} Safari/605.1.15`,
};
const system = fc.constantFrom(...Object.entries(systems));
const browser = fc.constantFrom(...Object.entries(browsers));

describe("the device behind a user agent", () => {
  it("is told by its own name, not by those it passes for", async () => {
    await fc.assert(
      fc.property(system, browser, version, (on, by, at) => {
        expect(deviceOf(`Mozilla/5.0 (${on[1]}) ${by[1](at)}`)).toEqual({
          browser: by[0],
          system: on[0],
        });
      }),
    );
  });

  it("is unknown when either half is", async () => {
    await fc.assert(
      fc.property(system, browser, version, (on, by, at) => {
        expect(deviceOf(`Mozilla/5.0 (${on[1]})`)).toBeUndefined();
        expect(deviceOf(`Mozilla/5.0 ${by[1](at)}`)).toBeUndefined();
      }),
    );
    for (const nothing of [null, undefined, ""]) {
      expect(deviceOf(nothing)).toBeUndefined();
    }
  });
});
