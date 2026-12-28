import * as fc from "fast-check";
import { expect, it } from "vitest";
import { FADE_SITE, SORTIES_SITE } from "../config";
import { wayBack } from "./way-back";

const sites = [FADE_SITE, SORTIES_SITE];

it("leads to the page of an app, whichever it is", async () => {
  await fc.assert(
    fc.property(
      fc.constantFrom(...sites),
      fc.webPath(),
      fc.webQueryParameters(),
      (site, path, query) => {
        const from = `${site}${path}?${query}`;
        expect(wayBack(from)?.href).toBe(new URL(from).href);
      },
    ),
  );
});

it("leads nowhere else", async () => {
  const lookalike = fc
    .tuple(fc.constantFrom(...sites), fc.domain())
    .chain(([site, other]) =>
      fc.constantFrom(
        `https://${other}/?${site}`,
        `https://${other}/${site}`,
        `${site}@${other}`,
        `${site}.${other}`,
        `//${other}`,
      ),
    );
  await fc.assert(
    fc.property(
      fc.oneof(
        lookalike,
        fc.webUrl(),
        fc.string(),
        fc.constantFrom(undefined, "javascript:alert(1)", "/drive"),
      ),
      (from) => {
        expect(wayBack(from)).toBeNull();
      },
    ),
  );
});
