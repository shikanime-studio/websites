import {
  defaultLanguage,
  languages,
} from "@shikanime-studio/design/i18n/languages";
import { languageOfPath, pathIn } from "@shikanime-studio/design/i18n/paths";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { writtenSite } from "./written-site";

const site = "https://example.com";
const codes = languages.map(({ code }) => code);
const language = fc.constantFrom(...codes);
const name = fc.stringMatching(/^[a-z]{3,6}$/);
const path = fc
  .array(name, { maxLength: 3 })
  .map((parts) => (parts.length === 0 ? "/" : `/${parts.join("/")}/`));
const pages = fc.uniqueArray(path, { minLength: 1, maxLength: 6 });

describe("a site of written pages", () => {
  it("has each page in every language, with its last slash and without", async () => {
    await fc.assert(
      fc.property(pages, path, language, (all, other, code) => {
        const { has } = writtenSite(site, all);
        for (const page of all) {
          const address = pathIn(code, page);
          expect(has(address)).toBe(true);
          expect(has(address.slice(0, -1) || "/")).toBe(true);
        }
        expect(has(pathIn(code, other))).toBe(all.includes(other));
      }),
    );
  });

  it("asks the reader for their language only where no address says it", async () => {
    await fc.assert(
      fc.property(
        pages,
        path,
        language,
        language,
        (all, other, code, asked) => {
          const { has, languageAt } = writtenSite(site, all);
          const address = pathIn(code, other);
          const own =
            languageOfPath(address) ?? (has(address) ? defaultLanguage : asked);
          expect(languageAt(address, () => asked)).toBe(own);
        },
      ),
    );
  });

  it("tells search engines of every page once, with all its languages", async () => {
    await fc.assert(
      fc.property(pages, (all) => {
        const text = writtenSite(site, all).sitemap();
        const places = Array.from(
          text.matchAll(/<loc>([^<]+)<\/loc>/g),
          ([, address]) => address,
        );
        const known = all.flatMap((page) =>
          codes.map((code) => new URL(pathIn(code, page), site).href),
        );
        expect(places.toSorted()).toEqual(known.toSorted());
        expect(text.match(/rel="alternate"/g)).toHaveLength(
          known.length * codes.length,
        );
      }),
    );
  });
});
