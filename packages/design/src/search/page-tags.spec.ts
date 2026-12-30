import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { languages } from "../i18n/languages";
import { canonicalAddress, pageTags } from "./page-tags";

const site = fc.webUrl({ validSchemes: ["https"] }).map((url) => {
  const { origin } = new URL(url);
  return origin;
});
const path = fc.webPath().map((text) => `/${text.replace(/^\/+/, "")}`);
const language = fc.constantFrom(...languages.map(({ code }) => code));
const page = fc.record({
  site,
  path,
  name: fc.string(),
  title: fc.string(),
  description: fc.string(),
  language,
});

describe("the one address of a page", () => {
  it("is the same whatever the page was opened with", async () => {
    await fc.assert(
      fc.property(
        site,
        path,
        fc.webQueryParameters(),
        fc.webFragments(),
        (at, to, query, fragment) => {
          expect(canonicalAddress(at, `${to}?${query}#${fragment}`)).toBe(
            canonicalAddress(at, to),
          );
        },
      ),
    );
  });

  it("stays on the site, and is its own one address", async () => {
    await fc.assert(
      fc.property(site, path, (at, to) => {
        const address = canonicalAddress(at, to);
        expect(address.startsWith(`${at}/`)).toBe(true);
        expect(canonicalAddress(at, address)).toBe(address);
      }),
    );
  });
});

describe("what a public page says of itself", () => {
  it("says everything once, but the other languages", async () => {
    await fc.assert(
      fc.property(page, fc.boolean(), (given, others) => {
        const keys = pageTags(given, others).map((tag) =>
          "name" in tag ? tag.name : tag.property,
        );
        const alternate = keys.filter((key) => key === "og:locale:alternate");
        expect(alternate).toHaveLength(others ? languages.length - 1 : 0);
        expect(new Set(keys).size).toBe(
          keys.length - Math.max(0, alternate.length - 1),
        );
      }),
    );
  });
});
