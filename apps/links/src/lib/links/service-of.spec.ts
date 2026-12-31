import { Struct } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { serviceOf, usualName } from "./service-of";

const known = {
  "github.com": "GitHub",
  "instagram.com": "Instagram",
  "x.com": "X",
} as const;

it("knows a service at its site and below, and by no other name", async () => {
  await fc.assert(
    fc.property(
      fc.constantFrom(...Struct.keys(known)),
      fc.stringMatching(/^[a-z]{1,8}$/),
      (site, word) => {
        for (const host of [site, `www.${site}`, `${word}.${site}`]) {
          expect(usualName(`https://${host}/${word}`)).toBe(known[site]);
        }
        for (const host of [`${word}-${site}`, `${site}.${word}.example`]) {
          expect(serviceOf(`https://${host}/${site}`)).toBeNull();
          expect(usualName(`https://${host}/`)).toBe(host);
        }
      },
    ),
  );
});
