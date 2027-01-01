import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { placeOf } from "./places";

describe("the place of an address", () => {
  it("is the name of its site", async () => {
    await fc.assert(
      fc.property(fc.domain(), fc.webPath(), (site, path) => {
        expect(placeOf(`https://${site}${path}`)).toBe(
          new URL(`https://${site}`).host,
        );
      }),
    );
  });

  it("is here for a program on the device, on any port", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom("localhost", "127.0.0.1", "[::1]"),
        fc.integer({ min: 1, max: 65_535 }),
        (host, port) => {
          expect(placeOf(`http://${host}:${port}/callback`)).toBe("here");
        },
      ),
    );
  });

  it("is not taken from a site that only looks like the device", () => {
    expect(placeOf("https://localhost.example/")).toBe("localhost.example");
    expect(placeOf("https://localhost@example.com/")).toBe("example.com");
  });

  it("is none for what is no address", () => {
    expect(placeOf("")).toBeUndefined();
    expect(placeOf("here")).toBeUndefined();
  });
});
