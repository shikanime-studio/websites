import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { redirectsOf } from "./redirects";

const path = fc.stringMatching(/^[a-z]{1,8}(\/[a-z]{1,8}){0,2}$/);
const safe = fc.oneof(
  fc
    .tuple(fc.domain(), path)
    .map(([domain, rest]) => `https://${domain}/${rest}`),
  fc
    .tuple(fc.integer({ min: 1024, max: 65_535 }), path)
    .map(([port, rest]) => `http://localhost:${port}/${rest}`),
);
const unsafe = fc.oneof(
  fc
    .tuple(fc.domain(), path)
    .map(([domain, rest]) => `http://${domain}/${rest}`),
  safe.map((address) => `${address}#part`),
  fc.domain().map((domain) => `https://someone:secret@${domain}/`),
  path,
  fc.constantFrom("javascript:alert(1)", "data:text/html,hi", "app://back"),
);

describe("the addresses an app is sent back to", () => {
  it("sorts every line into usable or not, once each", async () => {
    await fc.assert(
      fc.property(fc.array(safe), fc.array(unsafe), (good, bad) => {
        const { addresses, refused } = redirectsOf(
          [...good, ...bad].join("\n"),
        );
        expect(new Set(addresses)).toEqual(new Set(good));
        expect(new Set(refused)).toEqual(new Set(bad));
        expect(addresses).toHaveLength(new Set(good).size);
      }),
    );
  });

  it("does not mind blank lines and spaces around", async () => {
    const blank = fc.constantFrom("", " ", "\t", "\r");
    await fc.assert(
      fc.property(fc.array(fc.tuple(safe, blank)), (lines) => {
        const typed = lines
          .map(([address, space]) => `${space}${address}${space}\n${space}`)
          .join("\n");
        expect(redirectsOf(typed)).toEqual(
          redirectsOf(lines.map(([address]) => address).join("\n")),
        );
      }),
    );
  });
});
