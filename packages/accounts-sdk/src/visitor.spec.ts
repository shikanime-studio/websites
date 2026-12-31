import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { SitePath, siteSignIn } from "./visitor";

const accounts = "https://accounts.shikanime.studio";
const site = "https://shikanime.studio";
const isSitePath = Schema.is(SitePath);

/** A page of the site, in any language. */
const path = fc
  .tuple(
    fc.constantFrom("/", "/fr/", "/ja/"),
    fc.array(fc.stringMatching(/^[\w-]{1,12}$/), { maxLength: 3 }),
  )
  .map(
    ([start, names]) => `${start}${names.map((name) => `${name}/`).join("")}`,
  );

describe("signing in from the studio's site", () => {
  it("comes back to the page it was pressed on", async () => {
    await fc.assert(
      fc.property(path, (from) => {
        const { origin, pathname, searchParams } = new URL(
          siteSignIn(accounts, from),
        );
        expect([origin, pathname]).toEqual([accounts, "/login"]);
        expect(searchParams.get("site")).toBe(from);
        expect(isSitePath(from)).toBe(true);
      }),
    );
  });

  it("never leads to another site", async () => {
    const anything = fc.oneof(
      fc.string(),
      fc.webUrl(),
      fc.webUrl().map((url) => url.replace("https:", "")),
      fc.string().map((text) => `/${text}`),
      fc.string().map((text) => `/\\${text}`),
      fc.string().map((text) => `@${text}`),
    );
    await fc.assert(
      fc.property(anything, (text) => {
        fc.pre(isSitePath(text));
        expect(new URL(`${site}${text}`).origin).toBe(site);
      }),
      { numRuns: 1000 },
    );
  });
});
