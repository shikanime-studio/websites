import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { stepsPacket } from "./steps-packet";

describe("stepsPacket", () => {
  it("gives the steps back, whatever is written in them", async () => {
    const names = fc.array(fc.string({ unit: "binary" }));
    await fc.assert(
      fc.property(fc.oneof(names, fc.json()), (steps) => {
        const text = String.fromCharCode(...stepsPacket(JSON.stringify(steps)));
        const [, inside] = /<fade:steps>([^<>]*)<\/fade:steps>/.exec(text)!;
        const json = inside!
          .replaceAll("&lt;", "<")
          .replaceAll("&gt;", ">")
          .replaceAll("&amp;", "&");
        expect(JSON.parse(json)).toEqual(steps);
        // Nothing that XML has no letter for.
        expect(text).toMatch(/^[\n\x20-\x7E]*$/);
      }),
    );
  });
});
